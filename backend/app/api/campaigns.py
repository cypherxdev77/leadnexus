"""
Module: app/api/campaigns
Description: Endpoints REST pour les campagnes email.
             Création, lancement, pause, suivi des envois, test d'envoi.
"""
from __future__ import annotations
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from app.dependencies import DBSession
from app.schemas.campaign import CampaignCreate, CampaignUpdate, CampaignResponse, SendResponse
from db.repositories.campaign_repo import (
    create_campaign, get_campaign, get_campaigns, update_campaign, delete_campaign,
    get_sends_for_campaign,
    CampaignCreate as DBCampaignCreate, CampaignUpdate as DBCampaignUpdate,
)

router = APIRouter(prefix="/campaigns", tags=["campaigns"])


# ── Test email ────────────────────────────────────────────────────────────────

class TestEmailBody(BaseModel):
    to: str
    subject: str
    body: str


@router.post("/test-email", response_model=dict)
async def send_test_email(data: TestEmailBody):
    """Envoie un email de test immédiatement via ProtonMail."""
    from app_mail.sender import EmailSender
    sender = EmailSender()
    result = await sender.send_one_async(data.to, data.subject, data.body)
    if not result.success:
        raise HTTPException(status_code=500, detail=f"Échec d'envoi : {result.error}")
    return {"ok": True, "message": f"Email envoyé à {data.to}"}


@router.get("/ai-stats", response_model=dict)
async def get_ai_stats(db: DBSession):
    """
    Stats des analyses IA utilisables par une campagne en mode AI.
    Exclut les leads déjà contactés (statut = « ct »).
    """
    from sqlalchemy import select, func, case, and_
    from db.models.ai_analysis import AiAnalysis
    from db.models.lead import Lead

    result = await db.execute(
        select(
            func.count(AiAnalysis.id),
            func.sum(case((AiAnalysis.email_skipped.is_(True), 1), else_=0)),
            func.sum(case((
                and_(
                    AiAnalysis.email_skipped.is_(False),
                    AiAnalysis.email_subject.isnot(None),
                    AiAnalysis.email_body.isnot(None),
                ), 1), else_=0)),
        )
        .join(Lead, Lead.id == AiAnalysis.lead_id)
        .where(AiAnalysis.status == "done", Lead.status != "ct")
    )
    row = result.one()
    return {
        "total_analyzed": int(row[0] or 0),
        "skipped": int(row[1] or 0),
        "ready_to_send": int(row[2] or 0),
    }


@router.get("", response_model=list[CampaignResponse])
async def list_campaigns(db: DBSession, skip: int = 0, limit: int = 100):
    campaigns = await get_campaigns(db, skip, limit)
    return [CampaignResponse.model_validate(c) for c in campaigns]


@router.post("", response_model=CampaignResponse, status_code=201)
async def create_new_campaign(data: CampaignCreate, db: DBSession):
    mode = data.mode if data.mode in ("template", "ai", "selection") else "template"
    is_ai_driven = mode in ("ai", "selection")
    subject = data.subject or ("_ai_draft_" if is_ai_driven else "")
    body_template = data.body_template or ("_ai_draft_" if is_ai_driven else "")
    # Pour le mode selection, stocker les lead_ids dans filter_query
    fq = dict(data.filter_query)
    if mode == "selection" and data.lead_ids:
        fq["lead_ids"] = data.lead_ids
    elif mode == "ai" and data.lead_ids:
        fq["lead_ids"] = data.lead_ids
    campaign = await create_campaign(db, DBCampaignCreate(
        name=data.name, subject=subject, body_template=body_template,
        mode=mode, filter_query=fq, scheduled_at=data.scheduled_at,
    ))
    return CampaignResponse.model_validate(campaign)


@router.get("/{campaign_id}", response_model=CampaignResponse)
async def get_campaign_detail(campaign_id: int, db: DBSession):
    campaign = await get_campaign(db, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return CampaignResponse.model_validate(campaign)


@router.patch("/{campaign_id}", response_model=CampaignResponse)
async def update_existing_campaign(campaign_id: int, data: CampaignUpdate, db: DBSession):
    campaign = await get_campaign(db, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    if campaign.status not in ("draft", "paused"):
        raise HTTPException(status_code=400, detail="Cannot edit a running/completed campaign")
    updated = await update_campaign(db, campaign_id, DBCampaignUpdate(
        name=data.name, subject=data.subject, body_template=data.body_template,
        filter_query=data.filter_query, scheduled_at=data.scheduled_at,
    ))
    return CampaignResponse.model_validate(updated)


@router.delete("/{campaign_id}", status_code=204)
async def delete_existing_campaign(campaign_id: int, db: DBSession):
    campaign = await get_campaign(db, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    if campaign.status == "running":
        raise HTTPException(status_code=400, detail="Cannot delete a running campaign")
    await delete_campaign(db, campaign_id)


@router.post("/{campaign_id}/start", response_model=CampaignResponse)
async def start_campaign(campaign_id: int, db: DBSession, background_tasks: BackgroundTasks):
    campaign = await get_campaign(db, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    if campaign.status == "running":
        raise HTTPException(status_code=400, detail="Campaign already running")
    updated = await update_campaign(db, campaign_id, DBCampaignUpdate(status="running"))
    # Commit explicite AVANT de lancer le background task pour libérer le verrou SQLite.
    # Sans ça, le runner démarre pendant que cette transaction est encore ouverte
    # et SQLite (mono-writer) lève "database is locked".
    await db.commit()
    from mailer.campaign import CampaignRunner
    runner = CampaignRunner()
    background_tasks.add_task(runner.run, campaign_id)
    return CampaignResponse.model_validate(updated)


@router.post("/{campaign_id}/pause", response_model=CampaignResponse)
async def pause_campaign(campaign_id: int, db: DBSession):
    campaign = await get_campaign(db, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    updated = await update_campaign(db, campaign_id, DBCampaignUpdate(status="paused"))
    return CampaignResponse.model_validate(updated)


@router.get("/{campaign_id}/sends", response_model=list[SendResponse])
async def get_campaign_sends(campaign_id: int, db: DBSession):
    sends = await get_sends_for_campaign(db, campaign_id)
    return [SendResponse.model_validate(s) for s in sends]

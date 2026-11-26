"""
Module: app/api/ai_agent
Description: Endpoints REST pour l'agent IA (analyse leads, batch, résultats).
"""
from __future__ import annotations

import json
from fastapi import APIRouter, BackgroundTasks, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.dependencies import DBSession
from db.models.ai_analysis import AiAnalysis
from db.models.lead import Lead
from db.session import AsyncSessionLocal
from services.ai_service import (
    analyze_lead_with_ai,
    cancel_batch,
    get_batch_state,
    normalize_synthesis_for_display,
    run_batch_analysis,
)

router = APIRouter(prefix="/ai-agent", tags=["ai-agent"])


# ── Schémas ───────────────────────────────────────────────────────────────────

class AiAnalysisOut(BaseModel):
    id: int
    lead_id: int
    status: str
    synthesis: str | None
    issues: list[str]
    call_hooks: list[str] = []
    email_subject: str | None
    email_body: str | None
    email_skipped: bool = False
    email_skip_reason: str | None = None
    error_message: str | None
    model_fast: str | None
    model_smart: str | None
    created_at: str
    updated_at: str
    # Infos lead
    company_name: str | None = None
    lead_url: str | None = None
    quality_score: float | None = None
    primary_email: str | None = None


class BatchRunBody(BaseModel):
    lead_ids: list[int] | None = None  # None = tous les leads avec email


def _to_out(a: AiAnalysis) -> AiAnalysisOut:
    issues: list[str] = []
    if a.issues:
        try:
            issues = json.loads(a.issues)
        except Exception:
            issues = [a.issues]
    call_hooks: list[str] = []
    if getattr(a, "call_hooks", None):
        try:
            raw_ch = json.loads(a.call_hooks)
            if isinstance(raw_ch, list):
                call_hooks = [str(x).strip() for x in raw_ch if str(x).strip()][:5]
        except Exception:
            pass
    lead = a.lead
    return AiAnalysisOut(
        id=a.id,
        lead_id=a.lead_id,
        status=a.status,
        synthesis=normalize_synthesis_for_display(a.synthesis),
        issues=issues,
        call_hooks=call_hooks,
        email_subject=a.email_subject,
        email_body=a.email_body,
        email_skipped=bool(a.email_skipped),
        email_skip_reason=a.email_skip_reason,
        error_message=a.error_message,
        model_fast=a.model_fast,
        model_smart=a.model_smart,
        created_at=a.created_at.isoformat(),
        updated_at=a.updated_at.isoformat(),
        company_name=lead.company_name if lead else None,
        lead_url=lead.url if lead else None,
        quality_score=lead.quality_score if lead else None,
        primary_email=lead.primary_email if lead else None,
    )


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/status")
async def batch_status():
    """État du job batch en cours (ou dernier terminé)."""
    return get_batch_state()


@router.post("/run")
async def start_batch(body: BatchRunBody, background_tasks: BackgroundTasks):
    """Lance l'analyse IA de tous les leads (ou d'une sélection) en arrière-plan."""
    state = get_batch_state()
    if state["running"]:
        raise HTTPException(status_code=409, detail="Un batch est déjà en cours.")
    background_tasks.add_task(run_batch_analysis, AsyncSessionLocal, body.lead_ids)
    return {"ok": True, "message": "Batch IA démarré."}


@router.post("/cancel")
async def cancel_batch_endpoint():
    """Annule le batch en cours."""
    cancel_batch()
    return {"ok": True, "message": "Annulation demandée."}


@router.post("/analyze/{lead_id}", response_model=AiAnalysisOut)
async def analyze_single(lead_id: int, db: DBSession):
    """Analyse IA d'un seul lead (synchrone — attend la réponse)."""
    lead = await db.get(Lead, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead introuvable.")

    # Créer ou mettre à jour l'entrée
    result = await db.execute(select(AiAnalysis).where(AiAnalysis.lead_id == lead_id))
    analysis = result.scalar_one_or_none()
    if not analysis:
        analysis = AiAnalysis(lead_id=lead_id, status="running")
        db.add(analysis)
    else:
        analysis.status = "running"
        analysis.error_message = None
    await db.flush()
    await db.commit()

    try:
        data = await analyze_lead_with_ai(lead)
        analysis.status = "done"
        analysis.synthesis = data["synthesis"]
        analysis.issues = json.dumps(data["issues"], ensure_ascii=False)
        ch = data.get("call_hooks") or []
        analysis.call_hooks = json.dumps(ch, ensure_ascii=False) if ch else None
        analysis.email_subject = data["email_subject"]
        analysis.email_body = data["email_body"]
        analysis.email_skipped = data["email_skipped"]
        analysis.email_skip_reason = data["email_skip_reason"]
        analysis.model_fast = data["model_fast"]
        analysis.model_smart = data["model_smart"]
        analysis.error_message = None
    except Exception as exc:
        analysis.status = "error"
        analysis.error_message = str(exc)
        await db.commit()
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    await db.commit()

    # Recharger avec relation
    result2 = await db.execute(
        select(AiAnalysis).options(selectinload(AiAnalysis.lead)).where(AiAnalysis.id == analysis.id)
    )
    analysis = result2.scalar_one()
    return _to_out(analysis)


@router.get("/results", response_model=dict)
async def list_results(
    db: DBSession,
    page: int = Query(1, ge=1),
    size: int = Query(30, ge=1, le=100),
    status: str | None = None,
):
    """Liste paginée des analyses IA."""
    stmt = select(AiAnalysis).options(selectinload(AiAnalysis.lead))
    if status:
        stmt = stmt.where(AiAnalysis.status == status)

    count_stmt = select(func.count(AiAnalysis.id))
    if status:
        count_stmt = count_stmt.where(AiAnalysis.status == status)

    total_result = await db.execute(count_stmt)
    total = total_result.scalar_one()

    stmt = stmt.order_by(AiAnalysis.updated_at.desc()).offset((page - 1) * size).limit(size)
    result = await db.execute(stmt)
    items = [_to_out(a) for a in result.scalars().all()]

    return {"items": items, "total": total, "page": page, "size": size}


@router.get("/results/{lead_id}", response_model=AiAnalysisOut)
async def get_result(lead_id: int, db: DBSession):
    """Résultat IA d'un lead spécifique."""
    result = await db.execute(
        select(AiAnalysis).options(selectinload(AiAnalysis.lead)).where(AiAnalysis.lead_id == lead_id)
    )
    a = result.scalar_one_or_none()
    if not a:
        raise HTTPException(status_code=404, detail="Aucune analyse pour ce lead.")
    return _to_out(a)


@router.delete("/results/{lead_id}", status_code=204)
async def delete_result(lead_id: int, db: DBSession):
    """Supprime l'analyse d'un lead pour la relancer."""
    result = await db.execute(select(AiAnalysis).where(AiAnalysis.lead_id == lead_id))
    a = result.scalar_one_or_none()
    if not a:
        raise HTTPException(status_code=404, detail="Aucune analyse pour ce lead.")
    await db.delete(a)

"""
Module: mailer/campaign
Description: Orchestration complète d'une campagne email.
             Résout leads ciblés → crée envois → envoie avec rate limiting → met à jour statuts.
             Utilise les brouillons IA quand disponibles. Exécuté en background task FastAPI.
"""
from __future__ import annotations
import logging
from sqlalchemy import and_, select

from mailer.sender import EmailSender
from mailer.template import TemplateRenderer
from mailer.rate_limiter import RateLimiter
from mailer.bounce_handler import BounceHandler
from db.models.ai_analysis import AiAnalysis
from db.models.lead import Lead
from db.repositories.campaign_repo import (
    get_campaign, update_campaign, create_send, update_send_status,
    CampaignUpdate as DBCampaignUpdate, SendCreate,
)
from db.repositories.lead_repo import get_leads, LeadFilters, mark_lead_contacted
from sqlalchemy.ext.asyncio import AsyncSession
from db.session import AsyncSessionLocal
from services.ai_draft import get_draft_for_lead

logger = logging.getLogger("leadsqg.mailer.campaign")


async def _get_ai_ready_leads(db: AsyncSession, lead_ids: list[int] | None = None):
    """
    Retourne les leads avec analyse IA terminée, brouillon valide, non encore contactés.
    Si lead_ids est fourni, restreint aux IDs spécifiés.
    """
    conditions = [
        AiAnalysis.status == "done",
        AiAnalysis.email_skipped.is_(False),
        AiAnalysis.email_subject.isnot(None),
        AiAnalysis.email_body.isnot(None),
        Lead.primary_email.isnot(None),
        Lead.status != "ct",  # anti-doublon (déjà marqué contacté après envoi)
    ]
    if lead_ids:
        conditions.append(Lead.id.in_(lead_ids))
    result = await db.execute(
        select(Lead)
        .join(AiAnalysis, AiAnalysis.lead_id == Lead.id)
        .where(and_(*conditions))
        .order_by(AiAnalysis.updated_at.desc())
    )
    return list(result.scalars().all())


async def _get_email_skipped_lead_ids(db: AsyncSession, lead_ids: list[int]) -> set[int]:
    """Ids des leads dont l'analyse IA a marqué l'email comme invalide."""
    if not lead_ids:
        return set()
    result = await db.execute(
        select(AiAnalysis.lead_id).where(
            and_(AiAnalysis.lead_id.in_(lead_ids), AiAnalysis.email_skipped.is_(True))
        )
    )
    return set(result.scalars().all())


class CampaignRunner:
    def __init__(self) -> None:
        self._sender = EmailSender()
        self._renderer = TemplateRenderer()
        self._rate_limiter = RateLimiter(max_per_hour=300)
        self._bounce_handler = BounceHandler()
        self._paused: dict[int, bool] = {}

    async def run(self, campaign_id: int) -> None:
        async with AsyncSessionLocal() as db:
            campaign = await get_campaign(db, campaign_id)
            if not campaign:
                return

            mode = getattr(campaign, "mode", "template")
            fq = campaign.filter_query or {}
            lead_ids: list[int] | None = fq.get("lead_ids") or None

            if mode in ("ai", "selection"):
                targets = await _get_ai_ready_leads(db, lead_ids=lead_ids)
            else:
                if lead_ids:
                    # Sélection manuelle : on cible exactement ces leads
                    res = await db.execute(
                        select(Lead).where(
                            and_(
                                Lead.id.in_(lead_ids),
                                Lead.primary_email.isnot(None),
                                Lead.status != "ct",
                            )
                        )
                    )
                    leads = list(res.scalars().all())
                else:
                    filters = LeadFilters(
                        sector=fq.get("sector"),
                        country=fq.get("country"),
                        status=fq.get("status"),
                        score_min=fq.get("score_min"),
                        category_id=fq.get("category_id"),
                    )
                    leads, _ = await get_leads(db, filters, page=1, size=10000)
                bounced = set(await self._bounce_handler.get_bounced_emails(db))
                skipped_ids = await _get_email_skipped_lead_ids(db, [ld.id for ld in leads])
                targets = [
                    ld for ld in leads
                    if ld.primary_email and ld.primary_email not in bounced
                    and ld.id not in skipped_ids
                    and ld.status != "ct"  # anti-doublon
                ]

            await update_campaign(db, campaign_id, DBCampaignUpdate(total_recipients=len(targets)))
            await db.commit()

        sent = 0
        errors = 0

        for lead in targets:
            if self._paused.get(campaign_id):
                break

            async with AsyncSessionLocal() as db:
                campaign = await get_campaign(db, campaign_id)
                if not campaign:
                    break
                send = await create_send(db, SendCreate(
                    campaign_id=campaign_id, lead_id=lead.id,
                    email_address=lead.primary_email or "",
                ))
                await db.commit()

            mode = getattr(campaign, "mode", "template")

            async with AsyncSessionLocal() as db:
                campaign = await get_campaign(db, campaign_id)
                if not campaign:
                    break

                if mode == "ai":
                    # En mode AI, on utilise TOUJOURS le brouillon IA (déjà filtré)
                    draft = await get_draft_for_lead(db, lead.id)
                    if not draft:
                        # Ne devrait pas arriver — on skippe
                        logger.warning("Campaign %d lead #%d: AI draft manquant, skip", campaign_id, lead.id)
                        continue
                    subject, body = draft
                    logger.debug("Campaign %d lead #%d: AI draft", campaign_id, lead.id)
                else:
                    draft = await get_draft_for_lead(db, lead.id)
                    if draft:
                        subject, body = draft
                        logger.debug("Campaign %d lead #%d: using AI draft", campaign_id, lead.id)
                    else:
                        ctx = self._renderer.build_context({
                            "company_name": lead.company_name,
                            "primary_email": lead.primary_email,
                            "country": lead.country,
                            "sector": lead.sector,
                            "quality_score": lead.quality_score,
                            "url": lead.url,
                        })
                        subject = self._renderer.render_subject(campaign.subject, ctx)
                        body = self._renderer.render(campaign.body_template, ctx)

            await self._rate_limiter.acquire()
            result = await self._sender.send_one_async(lead.primary_email or "", subject, body)

            async with AsyncSessionLocal() as db:
                if result.success:
                    await update_send_status(
                        db, send.id, "sent",
                        sent_subject=subject,
                        sent_body=body,
                    )
                    await mark_lead_contacted(db, lead.id)
                    sent += 1
                else:
                    await update_send_status(db, send.id, "error", result.error)
                    errors += 1
                await db.commit()

            logger.info("Campaign %d: sent=%d errors=%d / %d", campaign_id, sent, errors, len(targets))

        async with AsyncSessionLocal() as db:
            status = "done" if not self._paused.get(campaign_id) else "paused"
            await update_campaign(db, campaign_id, DBCampaignUpdate(
                status=status, sent_count=sent, error_count=errors,
            ))
            await db.commit()

    def pause(self, campaign_id: int) -> None:
        self._paused[campaign_id] = True

    def resume(self, campaign_id: int) -> None:
        self._paused[campaign_id] = False

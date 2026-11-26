"""
Module: email/campaign
Description: Orchestration d'une campagne email de bout en bout.
             Résout les leads ciblés, crée les envois, envoie avec rate limiting,
             met à jour les statuts. Utilise les brouillons IA quand disponibles.
"""
from __future__ import annotations
import logging
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from .sender import EmailSender
from .template import TemplateRenderer
from .rate_limiter import RateLimiter
from .bounce_handler import BounceHandler
from db.models.ai_analysis import AiAnalysis
from db.repositories.campaign_repo import (
    get_campaign, update_campaign, create_send, update_send_status,
    CampaignUpdate as DBCampaignUpdate, SendCreate,
)
from db.repositories.lead_repo import get_leads, LeadFilters
from db.session import AsyncSessionLocal
from services.ai_draft import get_draft_for_lead

logger = logging.getLogger("leadsqg.app_mail.campaign")


async def _get_email_skipped_lead_ids(db: AsyncSession, lead_ids: list[int]) -> set[int]:
    """Ids des leads dont l'analyse IA a marqué l'email comme invalide (ne pas envoyer)."""
    if not lead_ids:
        return set()
    result = await db.execute(
        select(AiAnalysis.lead_id).where(
            and_(AiAnalysis.lead_id.in_(lead_ids), AiAnalysis.email_skipped.is_(True))
        )
    )
    return set(result.scalars().all())


class CampaignRunner:
    """Lance et supervise l'envoi d'une campagne email."""

    def __init__(self) -> None:
        self._sender = EmailSender()
        self._renderer = TemplateRenderer()
        self._rate_limiter = RateLimiter(max_per_hour=300)
        self._bounce_handler = BounceHandler()
        self._paused: dict[int, bool] = {}

    async def run(self, campaign_id: int) -> None:
        """Point d'entrée principal. Appelé en background task."""
        async with AsyncSessionLocal() as db:
            campaign = await get_campaign(db, campaign_id)
            if not campaign:
                logger.error("Campaign %d not found", campaign_id)
                return

            filters = LeadFilters(**(campaign.filter_query or {}))
            leads, total = await get_leads(db, filters, page=1, size=10000)

            bounced = set(await self._bounce_handler.get_bounced_emails(db))
            # Exclure les leads dont l'analyse IA a marqué l'email comme ignoré (blacklist)
            skipped_lead_ids = await _get_email_skipped_lead_ids(db, [l.id for l in leads])
            targets = [
                lead for lead in leads
                if lead.primary_email
                and lead.primary_email not in bounced
                and lead.id not in skipped_lead_ids
            ]

            await update_campaign(db, campaign_id, DBCampaignUpdate(total_recipients=len(targets)))
            await db.commit()

        sent = 0
        errors = 0

        for lead in targets:
            if self._paused.get(campaign_id):
                logger.info("Campaign %d paused.", campaign_id)
                break

            if not lead.primary_email:
                continue

            async with AsyncSessionLocal() as db:
                send = await create_send(db, SendCreate(
                    campaign_id=campaign_id, lead_id=lead.id,
                    email_address=lead.primary_email,
                ))
                await db.commit()
                send_id = send.id

            async with AsyncSessionLocal() as db:
                campaign = await get_campaign(db, campaign_id)
                if not campaign:
                    break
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
            result = await self._sender.send_one_async(lead.primary_email, subject, body)

            async with AsyncSessionLocal() as db:
                if result.success:
                    await update_send_status(db, send_id, "sent")
                    sent += 1
                else:
                    await update_send_status(db, send_id, "error", result.error)
                    errors += 1
                await db.commit()

            logger.info("Campaign %d: sent=%d errors=%d total=%d", campaign_id, sent, errors, len(targets))

        async with AsyncSessionLocal() as db:
            final_status = "done" if not self._paused.get(campaign_id) else "paused"
            await update_campaign(db, campaign_id, DBCampaignUpdate(
                status=final_status, sent_count=sent, error_count=errors,
            ))
            await db.commit()
        logger.info(
            "Campaign %d completed: status=%s sent=%d errors=%d",
            campaign_id, final_status, sent, errors,
        )

    def pause(self, campaign_id: int) -> None:
        self._paused[campaign_id] = True

    def resume(self, campaign_id: int) -> None:
        self._paused[campaign_id] = False

"""
Module: mailer/bounce_handler
Description: Enregistrement et consultation des emails bouncés.
             Un email bouncé est blacklisté pour les futures campagnes.
"""
from __future__ import annotations
import logging
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from db.models.email_campaign import EmailSend
from db.repositories.campaign_repo import update_send_status

logger = logging.getLogger("leadsqg.mailer.bounce_handler")


class BounceHandler:
    async def record_bounce(self, db: AsyncSession, send_id: int, reason: str) -> None:
        await update_send_status(db, send_id, "bounced", reason)
        logger.warning("Bounce recorded for send_id=%d", send_id)

    async def get_bounced_emails(self, db: AsyncSession) -> list[str]:
        result = await db.execute(
            select(EmailSend.email_address).where(EmailSend.status == "bounced").distinct()
        )
        return list(result.scalars().all())

    async def is_bounced(self, db: AsyncSession, email: str) -> bool:
        result = await db.execute(
            select(EmailSend.id)
            .where(EmailSend.email_address == email, EmailSend.status == "bounced")
            .limit(1)
        )
        return result.scalar_one_or_none() is not None

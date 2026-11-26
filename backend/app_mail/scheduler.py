"""
Module: email/scheduler
Description: Planificateur des campagnes email. Vérifie toutes les minutes
             les campagnes avec scheduled_at <= now et les lance automatiquement.
"""
from __future__ import annotations
import asyncio
import logging
from datetime import datetime, timezone
from sqlalchemy import select
from db.session import AsyncSessionLocal
from db.models.email_campaign import EmailCampaign

logger = logging.getLogger("leadsqg.app_mail.scheduler")


class EmailScheduler:
    """Lance automatiquement les campagnes planifiées."""

    def __init__(self) -> None:
        self._running = False
        self._task: asyncio.Task | None = None

    async def start(self) -> None:
        self._running = True
        self._task = asyncio.create_task(self._loop())
        logger.info("EmailScheduler started.")

    async def stop(self) -> None:
        self._running = False
        if self._task:
            self._task.cancel()

    async def _loop(self) -> None:
        while self._running:
            await self._check_scheduled()
            await asyncio.sleep(60)

    async def _check_scheduled(self) -> None:
        now = datetime.now(timezone.utc)
        async with AsyncSessionLocal() as db:
            result = await db.execute(
                select(EmailCampaign).where(
                    EmailCampaign.status == "scheduled",
                    EmailCampaign.scheduled_at <= now,
                )
            )
            campaigns = result.scalars().all()
            for campaign in campaigns:
                logger.info("Auto-launching scheduled campaign %d", campaign.id)
                from .campaign import CampaignRunner
                runner = CampaignRunner()
                asyncio.create_task(runner.run(campaign.id))

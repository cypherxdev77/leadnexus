"""
Module: mailer/scheduler
Description: Planificateur automatique des campagnes email programmées.
             Vérifie toutes les minutes les campagnes scheduled_at <= now.
"""
from __future__ import annotations
import asyncio
import logging
from datetime import datetime, timezone
from sqlalchemy import select
from db.session import AsyncSessionLocal
from db.models.email_campaign import EmailCampaign

logger = logging.getLogger("leadsqg.mailer.scheduler")


class EmailScheduler:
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
            campaigns = list(result.scalars().all())

        for campaign in campaigns:
            logger.info("Auto-launching campaign %d", campaign.id)
            from mailer.campaign import CampaignRunner
            asyncio.create_task(CampaignRunner().run(campaign.id))

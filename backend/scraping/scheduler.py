"""
Module: scraping/scheduler
Description: Orchestrateur du pipeline de scraping.
             Gère la file d'attente, dispatch les jobs, persiste les résultats.
             Interface avec la DB et le module d'analyse.
"""
from __future__ import annotations
import asyncio
import logging
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from scraping.pool import WorkerPool
from scraping.models import RawLeadData
from db.repositories import job_repo
from app.config import get_settings
from discovery.dedup import mark_seen

logger = logging.getLogger("leadsqg.scraping.scheduler")
settings = get_settings()


class ScrapingScheduler:
    """Planificateur principal du pipeline de scraping + auto-découverte intégrée."""

    def __init__(self, session_factory: async_sessionmaker[AsyncSession]) -> None:
        self._session_factory = session_factory
        self._pool = WorkerPool(
            size=settings.scraping_workers,
            delay_min=settings.scraping_delay_min,
            delay_max=settings.scraping_delay_max,
        )
        self._queue: asyncio.Queue[tuple[int, str, str]] = asyncio.Queue()
        self._running = False
        self._task: asyncio.Task | None = None
        self._done_count = 0
        self._failed_count = 0
        self._feeder = None

    async def start(self) -> None:
        if self._running:
            return
        await self._pool.start()
        self._running = True
        self._task = asyncio.create_task(self._run_loop())

        from discovery.auto_feed import AutoFeeder
        self._feeder = AutoFeeder(self._session_factory)
        self._feeder.set_scheduler(self)
        asyncio.create_task(self._feeder.start())

        logger.info("ScrapingScheduler démarré avec auto-découverte.")

    async def stop(self) -> None:
        self._running = False
        if self._feeder:
            await self._feeder.stop()
            self._feeder = None
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        await self._pool.stop()
        logger.info("ScrapingScheduler arrêté.")

    async def enqueue(self, urls: list[str], source: str = "manual") -> int:
        """Ajoute des URLs à la queue et crée les jobs en DB. Retourne le nb ajouté."""
        added = 0
        async with self._session_factory() as db:
            for url in urls:
                job = await job_repo.create_job(db, url, source)
                # Garde le cache discovery/dedup aligné avec les jobs (évite de ré-enfiler la même URL)
                mark_seen(url)
                await self._queue.put((job.id, url, source))
                added += 1
            await db.commit()
        logger.info("Enqueued %d URLs (source=%s)", added, source)
        return added

    async def get_status(self) -> dict[str, object]:
        feeder_stats = self._feeder.stats if self._feeder else {}
        return {
            "is_running": self._running,
            "queue_size": self._queue.qsize(),
            "workers_active": self._pool.active_workers,
            "jobs_done_today": self._done_count,
            "jobs_failed_today": self._failed_count,
            "discovery": feeder_stats,
        }

    async def _run_loop(self) -> None:
        """Boucle principale: consomme la queue et traite les jobs en parallèle."""
        tasks: set[asyncio.Task] = set()
        while self._running or not self._queue.empty():
            try:
                job_id, url, source = self._queue.get_nowait()
                task = asyncio.create_task(self._process_one(job_id, url, source))
                tasks.add(task)
                task.add_done_callback(tasks.discard)
                if len(tasks) >= settings.scraping_workers:
                    await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            except asyncio.QueueEmpty:
                if tasks:
                    await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
                else:
                    await asyncio.sleep(0.5)
        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)

    async def _process_one(self, job_id: int, url: str, source: str) -> None:
        """Traite un job: scrape puis analyse et persiste."""
        async with self._session_factory() as db:
            await job_repo.mark_job_running(db, job_id)
            await db.commit()

        raw: RawLeadData = await self._pool.process_job(url, source)

        async with self._session_factory() as db:
            if raw.error:
                await job_repo.mark_job_failed(db, job_id, "scraping_error", raw.error)
                self._failed_count += 1
                await db.commit()
                return

            from analysis.pipeline import process_single
            enriched = await process_single(db, raw)

            if enriched and enriched.db_id:
                await job_repo.mark_job_done(db, job_id, enriched.db_id)
                self._done_count += 1
            else:
                await job_repo.mark_job_failed(db, job_id, "analysis_rejected", "Lead rejected by analysis pipeline")
                self._failed_count += 1
            await db.commit()

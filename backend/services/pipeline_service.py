"""
Module: services/pipeline_service
Description: Service singleton pour le pipeline de scraping.
             Expose start/stop/enqueue/status. Gère le cycle de vie du scheduler.
"""
from __future__ import annotations
import logging
from sqlalchemy.ext.asyncio import AsyncSession
from db.session import AsyncSessionLocal

logger = logging.getLogger("leadsqg.services.pipeline")
_scheduler = None


async def get_scheduler():
    return _scheduler


async def start_pipeline() -> None:
    global _scheduler
    if _scheduler and _scheduler._running:
        logger.info("Pipeline already running.")
        return
    from scraping.scheduler import ScrapingScheduler
    _scheduler = ScrapingScheduler(AsyncSessionLocal)
    await _scheduler.start()
    logger.info("Pipeline started.")


async def stop_pipeline() -> None:
    global _scheduler
    if _scheduler:
        await _scheduler.stop()
        _scheduler = None
        logger.info("Pipeline stopped.")


async def enqueue_urls(urls: list[str], source: str, db: AsyncSession) -> int:
    if not _scheduler:
        raise RuntimeError("Pipeline not running")
    return await _scheduler.enqueue(urls, source)


async def get_pipeline_status() -> dict:
    if not _scheduler:
        return {
            "is_running": False, "queue_size": 0,
            "workers_active": 0, "jobs_done_today": 0, "jobs_failed_today": 0,
        }
    return await _scheduler.get_status()

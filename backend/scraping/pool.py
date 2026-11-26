"""
Module: scraping/pool
Description: Pool de workers Playwright. Gère la concurrence via asyncio.Semaphore.
             Distribue les jobs aux workers disponibles.
"""
from __future__ import annotations
import asyncio
import logging
from scraping.worker import ScrapingWorker
from scraping.models import RawLeadData
from scraping.retry import RetryConfig, with_retry

logger = logging.getLogger("leadsqg.scraping.pool")


class WorkerPool:
    """Pool de N workers Playwright avec contrôle de concurrence."""

    def __init__(self, size: int = 4, delay_min: float = 1.0, delay_max: float = 3.0) -> None:
        self.size = size
        self.delay_min = delay_min
        self.delay_max = delay_max
        self._workers: list[ScrapingWorker] = []
        self._semaphore: asyncio.Semaphore = asyncio.Semaphore(size)
        self._active_count = 0
        self._retry_config = RetryConfig(max_attempts=3, base_delay=2.0)

    @property
    def active_workers(self) -> int:
        return self._active_count

    async def start(self) -> None:
        self._workers = [
            ScrapingWorker(i, self.delay_min, self.delay_max) for i in range(self.size)
        ]
        await asyncio.gather(*[w.start() for w in self._workers])
        logger.info("WorkerPool started with %d workers.", self.size)

    async def stop(self) -> None:
        await asyncio.gather(*[w.stop() for w in self._workers])
        self._workers = []
        logger.info("WorkerPool stopped.")

    async def process_job(self, url: str, source: str = "pipeline") -> RawLeadData:
        """Scrape une URL avec retry. Utilise le prochain worker disponible."""
        async with self._semaphore:
            worker = self._get_available_worker()
            self._active_count += 1
            try:
                result = await with_retry(
                    lambda: worker.scrape(url, source),
                    self._retry_config,
                    label=f"scrape:{url[:60]}",
                )
                return result
            finally:
                self._active_count -= 1

    def _get_available_worker(self) -> ScrapingWorker:
        for w in self._workers:
            if not w.is_busy:
                return w
        return self._workers[0]  # Fallback: premier worker

"""
Module: email/rate_limiter
Description: Limite le débit d'envoi d'emails pour respecter les quotas ProtonMail.
             Implémentation via deque avec fenêtre glissante d'1 heure.
"""
from __future__ import annotations
import asyncio
import logging
from collections import deque
from datetime import datetime, timedelta, timezone

logger = logging.getLogger("leadsqg.app_mail.rate_limiter")


class RateLimiter:
    """Rate limiter fenêtre glissante 1 heure."""

    def __init__(self, max_per_hour: int = 500) -> None:
        self._max_per_hour = max_per_hour
        self._sent_timestamps: deque[datetime] = deque()

    def _cleanup_old(self) -> None:
        cutoff = datetime.now(timezone.utc) - timedelta(hours=1)
        while self._sent_timestamps and self._sent_timestamps[0] < cutoff:
            self._sent_timestamps.popleft()

    def get_current_rate(self) -> int:
        self._cleanup_old()
        return len(self._sent_timestamps)

    async def acquire(self) -> None:
        """Attend si le quota horaire est dépassé."""
        while True:
            self._cleanup_old()
            if len(self._sent_timestamps) < self._max_per_hour:
                self._sent_timestamps.append(datetime.now(timezone.utc))
                return
            wait_until = self._sent_timestamps[0] + timedelta(hours=1)
            wait_s = (wait_until - datetime.now(timezone.utc)).total_seconds()
            if wait_s > 0:
                logger.info("Rate limit reached. Waiting %.0fs...", wait_s)
                await asyncio.sleep(min(wait_s, 60))

    def reset(self) -> None:
        self._sent_timestamps.clear()

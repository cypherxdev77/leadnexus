"""
Module: scraping/retry
Description: Wrapper retry avec backoff exponentiel pour les coroutines de scraping.
"""
from __future__ import annotations
import asyncio
import logging
from collections.abc import Callable, Awaitable
from dataclasses import dataclass
from typing import Any, TypeVar

logger = logging.getLogger("leadsqg.scraping.retry")
T = TypeVar("T")


@dataclass
class RetryConfig:
    max_attempts: int = 3
    base_delay: float = 2.0
    backoff_factor: float = 2.0
    exceptions: tuple[type[Exception], ...] = (Exception,)


async def with_retry(
    coro_fn: Callable[[], Awaitable[T]],
    config: RetryConfig,
    label: str = "task",
) -> T:
    """Exécute une coroutine avec retry et backoff exponentiel."""
    last_exc: Exception | None = None
    for attempt in range(1, config.max_attempts + 1):
        try:
            return await coro_fn()
        except config.exceptions as exc:
            last_exc = exc
            if attempt < config.max_attempts:
                delay = config.base_delay * (config.backoff_factor ** (attempt - 1))
                logger.warning(
                    "[%s] Attempt %d/%d failed: %s — retrying in %.1fs",
                    label, attempt, config.max_attempts, exc, delay
                )
                await asyncio.sleep(delay)
            else:
                logger.error("[%s] All %d attempts failed: %s", label, config.max_attempts, exc)
    raise last_exc or RuntimeError(f"All attempts failed for {label}")

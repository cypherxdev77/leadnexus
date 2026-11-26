"""
Module: discovery/auto_feed
Description: Tâche de fond qui alimente le scheduler avec des URLs découvertes via DuckDuckGo.
             Cycle infini sur les combos secteur × keyword × région × ville.
             Chaque combo génère 5 variantes de requête (portée de ScrapLeadsPython/main.py).
"""
from __future__ import annotations
import asyncio
import logging
import random
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from discovery.sources import shuffled_combos, ddg_queries_for_combo, total_queries
from discovery.searcher import search_urls, close_browser
from discovery.dedup import filter_new_urls, load_seen_hashes

logger = logging.getLogger("leadsqg.discovery.auto_feed")

SEARCH_DELAY_MIN = 6.0
SEARCH_DELAY_MAX = 15.0
RESULTS_PER_QUERY = 10
MAX_QUEUE_SIZE = 50


class AutoFeeder:
    """
    Tâche de fond qui génère automatiquement des URLs à scraper.
    Architecture : combos (sector, keyword, region, ville) × 5 variantes DDG.
    """

    def __init__(self, session_factory: async_sessionmaker[AsyncSession]) -> None:
        self._session_factory = session_factory
        self._running = False
        self._task: asyncio.Task | None = None
        self._combos: list[tuple[str, str, str, str]] = []
        self._combo_index = 0
        self._query_index = 0
        self._current_queries: list[str] = []
        self._discovered_count = 0
        self._enqueued_count = 0
        self._queries_done = 0
        self._current_sector = "?"
        self._scheduler_ref = None

    def set_scheduler(self, scheduler) -> None:  # type: ignore[type-arg]
        self._scheduler_ref = scheduler

    async def start(self) -> None:
        if self._running:
            return
        logger.info("Chargement du cache de déduplication…")
        await load_seen_hashes(self._session_factory)
        self._combos = shuffled_combos()
        self._combo_index = 0
        self._query_index = 0
        self._current_queries = []
        self._running = True
        self._task = asyncio.create_task(self._feed_loop())
        logger.info(
            "AutoFeeder démarré — %d combos, ~%d requêtes possibles.",
            len(self._combos), total_queries(),
        )

    async def stop(self) -> None:
        self._running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        await close_browser()
        logger.info(
            "AutoFeeder arrêté. Requêtes: %d | Sites: %d | Enqueuées: %d.",
            self._queries_done, self._discovered_count, self._enqueued_count,
        )

    @property
    def stats(self) -> dict:
        return {
            "queries_total": total_queries(),
            "queries_done": self._queries_done,
            "discovered": self._discovered_count,
            "enqueued": self._enqueued_count,
            "combo_index": self._combo_index,
        }

    async def _feed_loop(self) -> None:
        while self._running:
            try:
                await self._do_next_query()
                delay = random.uniform(SEARCH_DELAY_MIN, SEARCH_DELAY_MAX)
                await asyncio.sleep(delay)
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                logger.error("AutoFeeder erreur: %s", exc)
                await asyncio.sleep(30)

    async def _do_next_query(self) -> None:
        if not self._scheduler_ref:
            return

        # Pause si la queue est déjà bien remplie
        status = await self._scheduler_ref.get_status()
        if status.get("queue_size", 0) >= MAX_QUEUE_SIZE:
            logger.debug("Queue pleine (%d), pause découverte.", status.get("queue_size"))
            await asyncio.sleep(15)
            return

        # Obtenir la prochaine requête dans le combo courant
        if not self._current_queries:
            if self._combo_index >= len(self._combos):
                random.shuffle(self._combos)
                self._combo_index = 0
                logger.info("🔄 Nouveau cycle — tous les combos parcourus.")
            self._current_sector, keyword, region, ville = self._combos[self._combo_index]
            self._current_queries = ddg_queries_for_combo(keyword, ville)
            self._combo_index += 1
            self._query_index = 0

        query = self._current_queries[self._query_index]
        self._query_index += 1
        if self._query_index >= len(self._current_queries):
            self._current_queries = []

        # Recherche
        sector_label = getattr(self, "_current_sector", "?")
        logger.info("🔍 [%s] '%s'", sector_label, query)
        urls = await search_urls(query, max_results=RESULTS_PER_QUERY)
        self._queries_done += 1
        self._discovered_count += len(urls)

        new_urls = filter_new_urls(urls)
        if not new_urls:
            logger.debug("Aucune URL nouvelle pour '%s'.", query)
            return

        enqueued = await self._scheduler_ref.enqueue(new_urls, source="discovery")
        self._enqueued_count += enqueued
        logger.info(
            "✅ +%d URL(s) | total enqueuées: %d | '%s'",
            enqueued, self._enqueued_count, query,
        )

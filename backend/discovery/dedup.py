"""
Module: discovery/dedup
Description: Filtre les URLs déjà présentes en DB (leads ou jobs).
             Utilise un cache en mémoire + vérification DB pour éviter les doublons.
"""
from __future__ import annotations
import logging
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from scraping.normalizer import compute_url_hash
from db.models.lead import Lead
from db.models.scrape_job import ScrapeJob

logger = logging.getLogger("leadsqg.discovery.dedup")

_seen_hashes: set[str] = set()


async def load_seen_hashes(session_factory: async_sessionmaker[AsyncSession]) -> None:
    """Charge en mémoire tous les hashes déjà connus (démarrage pipeline)."""
    global _seen_hashes
    async with session_factory() as db:
        lead_hashes = (await db.execute(select(Lead.url_hash))).scalars().all()
        job_urls = (await db.execute(select(ScrapeJob.url))).scalars().all()
    job_hashes = {compute_url_hash(u) for u in job_urls}
    _seen_hashes = set(lead_hashes) | job_hashes
    logger.info("Dedup cache chargé: %d URLs connues.", len(_seen_hashes))


def filter_new_urls(urls: list[str]) -> list[str]:
    """Retourne uniquement les URLs non encore vues. Met à jour le cache local."""
    new = []
    for url in urls:
        h = compute_url_hash(url)
        if h not in _seen_hashes:
            _seen_hashes.add(h)
            new.append(url)
    return new


def mark_seen(url: str) -> None:
    """Marque une URL comme vue (après enqueue)."""
    _seen_hashes.add(compute_url_hash(url))

"""
Module: analysis/deduplicator
Description: Détection des leads dupliqués via hash SHA256 de l'URL normalisée.
             Lookup DB avant persistance.
"""
from __future__ import annotations
from sqlalchemy.ext.asyncio import AsyncSession
from scraping.models import RawLeadData
from scraping.normalizer import compute_url_hash
from db.repositories.lead_repo import get_lead_by_hash


async def is_duplicate(db: AsyncSession, url_hash: str) -> bool:
    existing = await get_lead_by_hash(db, url_hash)
    return existing is not None


async def filter_duplicates(
    db: AsyncSession, leads: list[RawLeadData]
) -> tuple[list[RawLeadData], int]:
    unique: list[RawLeadData] = []
    dup_count = 0
    seen_hashes: set[str] = set()
    for lead in leads:
        h = compute_url_hash(lead.url)
        if h in seen_hashes or await is_duplicate(db, h):
            dup_count += 1
        else:
            seen_hashes.add(h)
            unique.append(lead)
    return unique, dup_count

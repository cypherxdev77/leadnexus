"""
Module: analysis/pipeline
Description: Orchestration complète RawLeadData → EnrichedLead → persistance DB.
             Appelle dans l'ordre: validate → deduplicate → score → enrich → segment → persist.
"""
from __future__ import annotations
import asyncio
import logging
from sqlalchemy.ext.asyncio import AsyncSession
from scraping.models import RawLeadData
from scraping.normalizer import compute_url_hash, normalize_url
from analysis.models import EnrichedLead
from analysis.validator import validate_lead
from analysis.scorer import score_lead, get_score_breakdown
from analysis.enricher import infer_country, infer_sector, extract_primary_email, extract_primary_phone
from analysis.segmenter import suggest_auto_tags
from analysis.deduplicator import is_duplicate
from discovery.dedup import mark_seen
from db.repositories.lead_repo import create_lead, add_tag_to_lead, LeadCreate
from db.repositories.tag_repo import get_tag_by_slug
from app.api.admin import SECTOR_TO_CATEGORY_SLUG

logger = logging.getLogger("leadsqg.analysis.pipeline")


async def process_single(db: AsyncSession, raw: RawLeadData) -> EnrichedLead | None:
    """Traite un RawLeadData. Retourne EnrichedLead ou None si rejeté."""
    validation = validate_lead(raw)
    if not validation.is_valid:
        logger.debug("Rejected (invalid): %s — %s", raw.url, validation.errors)
        return None

    url_hash = compute_url_hash(raw.url)
    if await is_duplicate(db, url_hash):
        logger.debug("Rejected (duplicate): %s", raw.url)
        return None

    quality_score = score_lead(raw)
    score_breakdown = get_score_breakdown(raw)

    country = infer_country(raw.url, raw.address)
    sector = infer_sector(raw.company_name, raw.url, raw.meta_description)
    if sector:
        score_breakdown["has_sector_hint"] = 0.5
        quality_score = min(10.0, quality_score + 0.5)

    primary_email = extract_primary_email(raw.emails)
    primary_phone = extract_primary_phone(raw.phones)

    enriched = EnrichedLead(
        url=normalize_url(raw.url),
        url_hash=url_hash,
        final_url=raw.final_url,
        company_name=raw.company_name,
        emails=raw.emails,
        primary_email=primary_email,
        phones=raw.phones,
        primary_phone=primary_phone,
        address=raw.address,
        country=country,
        social_links=raw.social_links,
        sector=sector,
        detected_tech=raw.detected_tech,
        meta_description=raw.meta_description,
        quality_score=quality_score,
        score_breakdown=score_breakdown,
        source=raw.source,
    )

    enriched.suggested_tags = suggest_auto_tags(raw, enriched)

    lead_data = LeadCreate(
        url=enriched.url,
        url_hash=enriched.url_hash,
        final_url=enriched.final_url,
        company_name=enriched.company_name,
        emails=enriched.emails,
        primary_email=enriched.primary_email,
        phones=enriched.phones,
        primary_phone=enriched.primary_phone,
        address=enriched.address,
        country=enriched.country,
        social_links=enriched.social_links,
        sector=enriched.sector,
        detected_tech=enriched.detected_tech,
        meta_description=enriched.meta_description,
        quality_score=enriched.quality_score,
        source=enriched.source,
        scraped_at=raw.scraped_at,
    )

    lead = await create_lead(db, lead_data)
    enriched.db_id = lead.id
    mark_seen(enriched.url)
    await db.flush()

    # Auto-assigner la catégorie selon le secteur
    if sector:
        await _auto_assign_category(db, lead, sector)

    for tag_name in enriched.suggested_tags:
        tag = await _get_or_create_auto_tag(db, tag_name)
        if tag:
            await add_tag_to_lead(db, lead.id, tag.id)

    logger.info(
        "Lead persisted: id=%d url=%s score=%.1f sector=%s",
        lead.id, lead.url[:60], quality_score, sector
    )
    return enriched


async def process_batch(db: AsyncSession, raws: list[RawLeadData]) -> list[EnrichedLead]:
    """Traite un batch de RawLeadData. Retourne les leads persistés."""
    tasks = [process_single(db, raw) for raw in raws]
    results = await asyncio.gather(*tasks, return_exceptions=True)
    enriched_leads: list[EnrichedLead] = []
    for r in results:
        if isinstance(r, EnrichedLead):
            enriched_leads.append(r)
        elif isinstance(r, Exception):
            logger.error("Batch processing error: %s", r)
    return enriched_leads


async def _auto_assign_category(db: AsyncSession, lead, sector: str) -> None:
    """Assigne la catégorie correspondant au secteur. Crée les catégories si absentes."""
    from sqlalchemy import select
    from db.models.category import Category

    sector_lower = sector.lower()
    target_slug = SECTOR_TO_CATEGORY_SLUG.get(sector_lower)

    # Chercher la catégorie par slug
    if target_slug:
        result = await db.execute(select(Category).where(Category.slug == target_slug))
        cat = result.scalar_one_or_none()
        if cat:
            lead.category_id = cat.id
            await db.flush()
            return

    # Fallback : catégorie "Autres"
    result = await db.execute(select(Category).where(Category.slug == "autres"))
    other = result.scalar_one_or_none()
    if other:
        lead.category_id = other.id
        await db.flush()


async def _get_or_create_auto_tag(db: AsyncSession, tag_name: str):
    """Récupère ou crée un tag automatique."""
    from db.models.tag import Tag
    existing = await get_tag_by_slug(db, Tag.to_slug(tag_name))
    if existing:
        return existing
    tag = Tag(name=tag_name, slug=Tag.to_slug(tag_name), color="#94a3b8", is_auto=True)
    db.add(tag)
    await db.flush()
    return tag

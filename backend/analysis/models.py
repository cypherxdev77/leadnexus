"""
Module: analysis/models
Description: Dataclasses pour les leads enrichis produits par l'analyse.
"""
from __future__ import annotations
from dataclasses import dataclass, field


@dataclass
class EnrichedLead:
    """Lead enrichi avec score qualité, secteur, pays, tags suggérés."""
    url: str
    url_hash: str
    final_url: str | None = None
    company_name: str | None = None
    emails: list[str] = field(default_factory=list)
    primary_email: str | None = None
    phones: list[str] = field(default_factory=list)
    primary_phone: str | None = None
    address: str | None = None
    country: str | None = None
    social_links: dict[str, str] = field(default_factory=dict)
    sector: str | None = None
    detected_tech: list[str] = field(default_factory=list)
    meta_description: str | None = None
    quality_score: float = 0.0
    score_breakdown: dict[str, float] = field(default_factory=dict)
    suggested_tags: list[str] = field(default_factory=list)
    category_id: int | None = None
    is_duplicate: bool = False
    rejection_reason: str | None = None
    source: str = "playwright"
    db_id: int | None = None  # ID en DB après persistance

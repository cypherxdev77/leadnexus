"""
Module: scraping/models
Description: Dataclasses pour les données brutes extraites par les scrapers.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from datetime import datetime, timezone


@dataclass
class RawLeadData:
    """Données brutes extraites depuis une URL par un worker Playwright."""
    url: str
    final_url: str | None = None
    html_content: str = ""
    emails: list[str] = field(default_factory=list)
    phones: list[str] = field(default_factory=list)
    company_name: str | None = None
    address: str | None = None
    social_links: dict[str, str] = field(default_factory=dict)
    detected_tech: list[str] = field(default_factory=list)
    meta_description: str | None = None
    scraped_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    source: str = "playwright"
    error: str | None = None
    status_code: int | None = None


@dataclass
class ErrorRecord:
    """Enregistrement d'une erreur de scraping."""
    url: str
    error_type: str
    error_message: str
    timestamp: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    attempts: int = 1

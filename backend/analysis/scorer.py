"""
Module: analysis/scorer
Description: Calcul du score de qualité d'un lead (0.0 à 10.0).
             Chaque critère est pondéré. Score = somme des critères.
"""
from __future__ import annotations
from scraping.models import RawLeadData

SCORE_CRITERIA: dict[str, float] = {
    "has_primary_email": 3.0,
    "has_phone": 1.5,
    "has_company_name": 1.0,
    "has_address": 1.0,
    "has_social_link": 0.5,
    "has_meta_description": 0.5,
    "has_technology": 0.5,
    "has_multiple_emails": 0.5,
    "no_redirect_error": 0.5,
    "has_sector_hint": 0.5,
}
MAX_SCORE = sum(SCORE_CRITERIA.values())  # 10.0


def score_lead(data: RawLeadData) -> float:
    breakdown = get_score_breakdown(data)
    raw = sum(breakdown.values())
    # Plafonner à 6.0 si pas de téléphone ni adresse (évite 9/10 pour des sites peu complets)
    if (breakdown.get("has_phone") or 0) == 0 and (breakdown.get("has_address") or 0) == 0:
        raw = min(raw, 6.0)
    return round(min(raw, MAX_SCORE), 2)


def get_score_breakdown(data: RawLeadData) -> dict[str, float]:
    breakdown: dict[str, float] = {}
    valid_emails = [e for e in data.emails if "@" in e]

    breakdown["has_primary_email"] = SCORE_CRITERIA["has_primary_email"] if valid_emails else 0.0
    breakdown["has_phone"] = SCORE_CRITERIA["has_phone"] if data.phones else 0.0
    breakdown["has_company_name"] = SCORE_CRITERIA["has_company_name"] if data.company_name else 0.0
    breakdown["has_address"] = SCORE_CRITERIA["has_address"] if data.address else 0.0
    breakdown["has_social_link"] = SCORE_CRITERIA["has_social_link"] if data.social_links else 0.0
    breakdown["has_meta_description"] = (
        SCORE_CRITERIA["has_meta_description"] if data.meta_description else 0.0
    )
    # Au moins 2 technos détectées pour le bonus (évite 0.5 pour un seul "Bootstrap")
    breakdown["has_technology"] = (
        SCORE_CRITERIA["has_technology"] if (data.detected_tech and len(data.detected_tech) >= 2) else 0.0
    )
    breakdown["has_multiple_emails"] = SCORE_CRITERIA["has_multiple_emails"] if len(valid_emails) >= 2 else 0.0
    breakdown["no_redirect_error"] = (
        SCORE_CRITERIA["no_redirect_error"]
        if (data.final_url and data.error is None)
        else 0.0
    )
    breakdown["has_sector_hint"] = 0.0  # Rempli par enricher

    return breakdown

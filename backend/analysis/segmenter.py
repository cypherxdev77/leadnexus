"""
Module: analysis/segmenter
Description: Suggestion de tags automatiques et de catégories basée sur les données du lead.
"""
from __future__ import annotations
from scraping.models import RawLeadData
from analysis.models import EnrichedLead

AUTO_TAG_RULES: list[dict] = [
    {"tag": "ecommerce", "condition": lambda r, _: "Shopify" in r.detected_tech or "Magento" in r.detected_tech},
    {"tag": "wordpress", "condition": lambda r, _: "WordPress" in r.detected_tech},
    {"tag": "avec-telephone", "condition": lambda r, _: bool(r.phones)},
    {"tag": "avec-reseaux-sociaux", "condition": lambda r, _: bool(r.social_links)},
    {"tag": "haut-score", "condition": lambda _, e: e.quality_score >= 7.0},
    {"tag": "score-moyen", "condition": lambda _, e: 4.0 <= e.quality_score < 7.0},
    {"tag": "sans-email", "condition": lambda r, _: not r.emails},
    {"tag": "france", "condition": lambda _, e: e.country == "France"},
]


def suggest_auto_tags(data: RawLeadData, enriched: EnrichedLead) -> list[str]:
    tags: list[str] = []
    for rule in AUTO_TAG_RULES:
        try:
            if rule["condition"](data, enriched):
                tags.append(rule["tag"])
        except Exception:
            pass
    if enriched.sector:
        tags.append(enriched.sector)
    return tags

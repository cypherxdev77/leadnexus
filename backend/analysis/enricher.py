"""
Module: analysis/enricher
Description: Enrichissement des leads sans API externe.
             Inférence du pays (TLD), du secteur (mots-clés), extraction des contacts primaires.
"""
from __future__ import annotations
import re

TLD_TO_COUNTRY: dict[str, str] = {
    "fr": "France", "be": "Belgique", "ch": "Suisse", "de": "Allemagne",
    "es": "Espagne", "it": "Italie", "pt": "Portugal", "nl": "Pays-Bas",
    "uk": "Royaume-Uni", "com": "International", "io": "International",
}

SECTOR_KEYWORDS: dict[str, list[str]] = {
    "restauration": ["restaurant", "brasserie", "bistrot", "pizzeria", "traiteur", "cuisine", "gastronomie"],
    "hôtellerie": ["hotel", "hôtel", "chambre", "gîte", "auberge", "résidence", "logis"],
    "immobilier": ["immobilier", "agence", "location", "vente", "appartement", "maison", "locatif"],
    "automobile": ["garage", "auto", "voiture", "véhicule", "carrosserie", "concessionnaire"],
    "bâtiment": ["plombier", "électricien", "peintre", "menuisier", "maçon", "btp", "artisan"],
    "beauté": ["coiffeur", "salon", "esthétique", "beauté", "spa", "nail", "cosmétique"],
    "santé": ["médecin", "dentiste", "cabinet", "clinique", "pharmacie", "kiné", "infirmier"],
    "e-commerce": ["shopify", "boutique", "shop", "panier", "commande", "livraison"],
    "tourisme": ["voyage", "tourisme", "excursion", "guide", "agence de voyage"],
    "service": ["consulting", "conseil", "formation", "service", "assistance"],
}

PRIORITY_EMAIL_PREFIXES = ["contact", "info", "hello", "bonjour", "accueil", "pro", "commercial"]


def infer_country(url: str, address: str | None = None) -> str | None:
    if address and ("france" in address.lower() or re.search(r"\b\d{5}\b", address)):
        return "France"
    match = re.search(r"\.([a-z]{2,3})(?:/|$)", url.lower())
    if match:
        tld = match.group(1)
        return TLD_TO_COUNTRY.get(tld)
    return None


def infer_sector(company_name: str | None, url: str, meta: str | None = None) -> str | None:
    # N'utiliser que company_name et meta pour éviter d'accorder has_sector_hint à presque
    # tous les leads (les URLs contiennent souvent "shop", "service", "consulting", etc.).
    text = " ".join(filter(None, [company_name, meta])).lower()
    best_sector: str | None = None
    best_count = 0
    for sector, keywords in SECTOR_KEYWORDS.items():
        count = sum(1 for kw in keywords if kw in text)
        if count > best_count:
            best_count = count
            best_sector = sector
    # Exiger au moins 2 mots-clés pour un secteur (notation plus discriminante).
    return best_sector if best_count >= 2 else None


def extract_primary_email(emails: list[str]) -> str | None:
    if not emails:
        return None
    for prefix in PRIORITY_EMAIL_PREFIXES:
        for email in emails:
            if email.startswith(f"{prefix}@") or f"+{prefix}@" in email:
                return email
    return emails[0]


def extract_primary_phone(phones: list[str]) -> str | None:
    if not phones:
        return None
    return phones[0]

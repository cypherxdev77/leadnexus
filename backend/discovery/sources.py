"""
Module: discovery/sources
Description: Banque de requêtes issues de l'ancien projet ScrapLeadsPython.
             Structure: secteurs × keywords × régions × villes → combos ciblés.
             Chaque combo génère 5 variantes de requête DuckDuckGo.
"""
from __future__ import annotations
import itertools
import random

SECTORS: dict[str, list[str]] = {
    "hotellerie": [
        "hotel", "chambre d'hôtes", "gîte rural", "auberge",
        "résidence hôtelière", "boutique hotel", "logis de france",
    ],
    "automobile": [
        "garage automobile", "concessionnaire auto", "carrosserie auto",
        "vente voiture occasion", "contrôle technique auto",
        "location voiture", "réparation auto rapide",
    ],
    "restaurant": [
        "restaurant gastronomique", "brasserie", "bistrot", "pizzeria",
        "traiteur", "restaurant asiatique", "boulangerie pâtisserie",
        "café brasserie", "restaurant traditionnel", "kebab",
    ],
    "immobilier": [
        "agence immobilière", "promotion immobilière",
        "gestion locative", "syndic copropriété",
    ],
    "sante": [
        "clinique privée", "cabinet médical", "pharmacie",
        "cabinet dentaire", "kinésithérapie", "ostéopathie",
    ],
    "beaute": [
        "salon de coiffure", "institut de beauté", "spa bien-être",
        "centre esthétique", "onglerie",
    ],
    "batiment": [
        "plombier chauffagiste", "électricien", "menuiserie",
        "maçonnerie", "peintre bâtiment", "couvreur", "serrurier",
    ],
    "tourisme": [
        "agence de voyage", "activité touristique",
        "location saisonnière", "camping",
    ],
    "services": [
        "agence web", "graphiste", "photographe professionnel",
        "expert comptable", "avocat", "notaire",
        "déménageur", "pressing", "auto-école",
    ],
    "sport_loisirs": [
        "salle de sport", "club fitness", "yoga studio",
        "club de tennis", "piscine privée",
    ],
}

REGIONS: dict[str, list[str]] = {
    "PACA": [
        "Marseille", "Nice", "Toulon", "Aix-en-Provence", "Avignon",
        "Cannes", "Antibes", "Arles", "Fréjus", "Gap",
        "Salon-de-Provence", "La Seyne-sur-Mer", "Martigues",
    ],
    "IDF": [
        "Paris", "Versailles", "Boulogne-Billancourt", "Saint-Denis",
        "Argenteuil", "Montreuil", "Créteil", "Nanterre",
        "Vitry-sur-Seine", "Aubervilliers", "Colombes", "Massy",
        "Évry-Courcouronnes", "Melun", "Pontoise", "Cergy",
    ],
    "AUVERGNE_RA": [
        "Lyon", "Grenoble", "Saint-Étienne", "Clermont-Ferrand",
        "Villeurbanne", "Chambéry", "Annecy", "Valence",
        "Bron", "Vénissieux", "Meylan",
    ],
    "OCCITANIE": [
        "Toulouse", "Montpellier", "Nîmes", "Perpignan", "Albi",
        "Carcassonne", "Narbonne", "Béziers", "Mende",
    ],
    "BRETAGNE_PDL": [
        "Nantes", "Rennes", "Brest", "Angers", "Le Mans",
        "Saint-Nazaire", "Lorient", "Vannes", "Quimper",
    ],
    "NORDPICARDIE": [
        "Lille", "Rouen", "Amiens", "Dunkerque", "Valenciennes",
        "Roubaix", "Tourcoing", "Calais", "Le Havre",
    ],
    "GRANDEST": [
        "Strasbourg", "Metz", "Nancy", "Reims", "Mulhouse",
        "Colmar", "Troyes", "Charleville-Mézières",
    ],
    "AUTRES": [
        "Bordeaux", "Bayonne", "La Rochelle", "Poitiers",
        "Tours", "Orléans", "Dijon", "Besançon", "Caen", "Pau",
    ],
}

_QUERY_VARIANTS = [
    "{keyword} {ville}",
    "{keyword} {ville} site:.fr",
    "{keyword} {ville} contact",
    "{keyword} {ville} france",
    "{keyword} {ville} site web",
]


def ddg_queries_for_combo(keyword: str, ville: str) -> list[str]:
    """Génère les 5 variantes de requête pour un combo keyword × ville."""
    return [v.format(keyword=keyword, ville=ville) for v in _QUERY_VARIANTS]


def all_combos() -> list[tuple[str, str, str, str]]:
    """Retourne tous les combos (sector, keyword, region, ville)."""
    combos = []
    for sector, keywords in SECTORS.items():
        for kw in keywords:
            for region, villes in REGIONS.items():
                for ville in villes:
                    combos.append((sector, kw, region, ville))
    return combos


def shuffled_combos() -> list[tuple[str, str, str, str]]:
    """Retourne les combos mélangés aléatoirement."""
    combos = all_combos()
    random.shuffle(combos)
    return combos


def total_queries() -> int:
    """Nombre total de requêtes possibles (combos × 5 variantes)."""
    return len(all_combos()) * len(_QUERY_VARIANTS)

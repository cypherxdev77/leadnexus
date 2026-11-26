"""
Détection des numéros attribués à un État membre de l’Union européenne (E.164 / formats nationaux).
Royaume-Uni (+44) et autres pays hors UE sont exclus.
"""
from __future__ import annotations

import json
from typing import Any

import phonenumbers
from phonenumbers import NumberParseException, region_code_for_number

# États membres UE (ISO 3166-1 alpha-2), 27 membres — pas EEE hors UE (ex. Islande, Norvège).
# Préfixes E.164 (sans « + ») pour filtres SQL PostgreSQL — pays UE (27), hors UK (+44).
# Aligné sur EU_REGION_CODES ; couvre les numéros en format international (+…).
# Les formats nationaux sans indicatif (ex. 06… FR) restent gérés côté SQLite via phonenumbers.
EU_E164_PREFIXES_FOR_SQL: tuple[str, ...] = (
    "359",
    "358",
    "357",
    "356",
    "353",
    "351",
    "386",
    "385",
    "421",
    "420",
    "372",
    "371",
    "370",
    "352",
    "49",
    "48",
    "46",
    "45",
    "43",
    "40",
    "39",
    "36",
    "34",
    "33",
    "32",
    "31",
    "30",
)

EU_REGION_CODES = frozenset(
    {
        "AT",
        "BE",
        "BG",
        "HR",
        "CY",
        "CZ",
        "DK",
        "EE",
        "FI",
        "FR",
        "DE",
        "GR",
        "HU",
        "IE",
        "IT",
        "LV",
        "LT",
        "LU",
        "MT",
        "NL",
        "PL",
        "PT",
        "RO",
        "SK",
        "SI",
        "ES",
        "SE",
    }
)

# Régions par défaut pour numéros nationaux sans indicatif (FR, BE, DE…)
_DEFAULT_REGIONS_TRY = (
    "FR",
    "BE",
    "DE",
    "ES",
    "IT",
    "NL",
    "PL",
    "PT",
    "AT",
    "IE",
    "SE",
    "DK",
    "FI",
    "GR",
    "CZ",
    "SK",
    "RO",
    "HU",
    "BG",
    "HR",
    "SI",
    "LT",
    "LV",
    "EE",
    "LU",
    "MT",
    "CY",
)


def is_eu_phone_number(raw: str | None) -> bool:
    """True si le numéro est valide et attribué à un pays de l’UE."""
    if not raw or not isinstance(raw, str):
        return False
    s = raw.strip()
    if not s:
        return False
    if s.startswith("+"):
        try:
            n = phonenumbers.parse(s, None)
            if not phonenumbers.is_valid_number(n):
                return False
            r = region_code_for_number(n)
            return r is not None and r in EU_REGION_CODES
        except NumberParseException:
            return False
    for reg in _DEFAULT_REGIONS_TRY:
        try:
            n = phonenumbers.parse(s, reg)
            if not phonenumbers.is_valid_number(n):
                continue
            r = region_code_for_number(n)
            if r is not None and r in EU_REGION_CODES:
                return True
        except NumberParseException:
            continue
    return False


def lead_has_eu_phone(primary_phone: str | None, phones_json: Any) -> bool:
    """Au moins un numéro (principal ou liste JSON) est UE."""
    if primary_phone and is_eu_phone_number(primary_phone.strip()):
        return True
    if phones_json is None:
        return False
    if isinstance(phones_json, list):
        arr = phones_json
    elif isinstance(phones_json, str):
        try:
            arr = json.loads(phones_json)
        except json.JSONDecodeError:
            return False
    else:
        return False
    if not isinstance(arr, list):
        return False
    return any(p and is_eu_phone_number(str(p).strip()) for p in arr)

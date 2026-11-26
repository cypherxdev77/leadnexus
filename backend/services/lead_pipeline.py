"""
Règles métier du pipeline de qualification LeadNexus (statuts membre).
Progression : nc → ct → pm → rdv ; kol = disqualifié (terminal).
"""
from __future__ import annotations

from fastapi import HTTPException

# Ordre strict du pipeline principal (hors kol)
_PIPELINE_ORDER: dict[str, int] = {
    "nc": 0,
    "ct": 1,
    "pm": 2,
    "rdv": 3,
}

PIPELINE_STATUSES = frozenset(_PIPELINE_ORDER) | {"kol"}

# Anciennes valeurs (imports, migrations partielles) → codes pipeline actuels
_LEGACY_STATUS_MAP: dict[str, str] = {
    "new": "nc",
    "contacted": "ct",
    "contacted_manual": "ct",
    "qualified": "pm",
    "rejected": "kol",
}


def normalize_pipeline_status(raw: str | None) -> str:
    """Aligne un statut stocké en base sur nc / ct / pm / rdv / kol."""
    if raw is None or (isinstance(raw, str) and not raw.strip()):
        return "nc"
    s = raw.strip()
    return _LEGACY_STATUS_MAP.get(s, s)


def legacy_raw_statuses_for_canonical(canonical: str) -> list[str]:
    """
    Valeurs possibles en colonne Lead.status pour un filtre pipeline canonique
    (inclut les alias historiques : rejected → kol, qualified → pm, etc.).
    """
    raws: list[str] = [canonical]
    for old, c in _LEGACY_STATUS_MAP.items():
        if c == canonical and old not in raws:
            raws.append(old)
    return raws


def is_valid_status(value: str) -> bool:
    return value in PIPELINE_STATUSES


def assert_valid_transition(from_status: str, to_status: str) -> None:
    """
    Vérifie qu'un changement de statut est autorisé.
    - Pas de retour en arrière sur le pipeline principal (nc→ct→pm→rdv).
    - Passage à kol depuis n'importe quel état sauf depuis kol (terminal).
    - rdv → uniquement kol.
    """
    from_status = normalize_pipeline_status(from_status)
    to_status = normalize_pipeline_status(to_status)
    if from_status == to_status:
        return
    if not is_valid_status(from_status) or not is_valid_status(to_status):
        raise HTTPException(status_code=400, detail="Statut de lead invalide.")
    if from_status == "kol":
        if to_status == "nc":
            return  # Réhabilitation : remise à zéro autorisée (erreurs de qualification).
        raise HTTPException(
            status_code=400,
            detail="Un lead disqualifié ne peut être que réhabilité (remis en Non contacté).",
        )
    if to_status == "kol":
        return
    if to_status not in _PIPELINE_ORDER:
        raise HTTPException(status_code=400, detail="Transition de statut interdite.")
    if from_status not in _PIPELINE_ORDER:
        raise HTTPException(status_code=400, detail="Statut source invalide pour une transition.")
    o_from = _PIPELINE_ORDER[from_status]
    o_to = _PIPELINE_ORDER[to_status]
    if o_to < o_from:
        raise HTTPException(
            status_code=400,
            detail="Retour en arrière sur le pipeline (nc→ct→pm→rdv) interdit.",
        )
    if o_to > o_from + 1:
        raise HTTPException(
            status_code=400,
            detail="Les statuts doivent progresser étape par étape (nc → ct → pm → rdv).",
        )

"""
Tests d'intégration : chargement de GROQ_API_KEY avant tout import applicatif.

Problème fréquent : `export GROQ_API_KEY=gsk_...` (placeholder doc) écrase la clé
valide dans backend/.env → 401. On retire les placeholders et on lit les .env si besoin.
"""
from __future__ import annotations

import os
from pathlib import Path


def _looks_like_placeholder_groq_key(value: str) -> bool:
    v = value.strip()
    if not v:
        return True
    if v in ("gsk_...", "gsk_") or "..." in v:
        return True
    if v.startswith("gsk_") and len(v) < 40:
        return True
    return False


def _parse_env_file(path: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    if not path.is_file():
        return out
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, val = line.partition("=")
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key:
            out[key] = val
    return out


def _bootstrap_groq_api_key() -> None:
    """Assure une clé exploitable pour les tests live (sans écraser une vraie export)."""
    current = os.environ.get("GROQ_API_KEY", "").strip()
    if _looks_like_placeholder_groq_key(current):
        os.environ.pop("GROQ_API_KEY", None)

    if os.environ.get("GROQ_API_KEY", "").strip():
        return

    backend_dir = Path(__file__).resolve().parents[2]  # backend/tests/integration -> backend
    merged: dict[str, str] = {}
    for name in (".env", ".env.secrets"):
        merged.update(_parse_env_file(backend_dir / name))
    parent = backend_dir.parent
    merged.update(_parse_env_file(parent / ".env"))

    for key in ("GROQ_API_KEY", "groq_api_key"):
        if key in merged and merged[key] and not _looks_like_placeholder_groq_key(merged[key]):
            os.environ["GROQ_API_KEY"] = merged[key]
            return


_bootstrap_groq_api_key()

# Invalider le cache Settings si config déjà importé (re-exécution rare)
try:
    from app.config import get_settings

    get_settings.cache_clear()
except Exception:
    pass

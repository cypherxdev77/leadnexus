"""
Module: config
Description: Configuration centralisée via Pydantic BaseSettings.
             Toutes les valeurs viennent de .env ou variables d'environnement.
             Max 500 lignes. Règle: jamais de valeur sensible en dur.

             Ordre des fichiers (dernier gagne) : backend/.env → backend/.env.secrets →
             **.env à la racine du dépôt**.

             Groq : Pydantic donne la priorité aux **variables d'environnement** sur les fichiers.
             Une `GROQ_API_KEY` vide / exportée par erreur dans le shell écrase alors le `.env`.
             `_inject_groq_key_from_repo_root()` lit `<repo>/.env` et applique la clé si la variable
             courante est absente ou invalide (clé API attendue : `GROQ_API_KEY` à la racine).
"""
from __future__ import annotations

import logging
import os
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

_cfg_log = logging.getLogger("leadsqg.config")

_BACKEND_DIR = Path(__file__).resolve().parent.parent
_REPO_ROOT = _BACKEND_DIR.parent

_ENV_FILES = (
    str(_BACKEND_DIR / ".env"),
    str(_BACKEND_DIR / ".env.secrets"),
    str(_REPO_ROOT / ".env"),
)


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


def _groq_key_looks_valid(value: str) -> bool:
    v = (value or "").strip()
    if len(v) < 40:
        return False
    return v.startswith("gsk_")


def _inject_groq_key_from_repo_root() -> None:
    """
    Si GROQ_API_KEY dans l'environnement est absente ou invalide, prendre la valeur
    dans `<dépôt>/.env` (clé `GROQ_API_KEY`). C'est la source attendue pour l'agent IA.
    """
    root_env = _REPO_ROOT / ".env"
    merged = _parse_env_file(root_env)
    for k in ("GROQ_API_KEY", "groq_api_key"):
        if k in merged and merged[k]:
            from_file = merged[k].strip()
            if not _groq_key_looks_valid(from_file):
                continue
            current = os.environ.get("GROQ_API_KEY", "").strip()
            if not _groq_key_looks_valid(current):
                os.environ["GROQ_API_KEY"] = from_file
                _cfg_log.info(
                    "GROQ_API_KEY chargée depuis %s (variable d'environnement absente ou invalide).",
                    root_env,
                )
            return


_inject_groq_key_from_repo_root()


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=_ENV_FILES,
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Database
    database_url: str = "sqlite+aiosqlite:///./data/leadsqg.db"

    # Backend server
    backend_port: int = 8000

    # Scraping
    scraping_workers: int = 4
    scraping_delay_min: float = 1.0
    scraping_delay_max: float = 5.0

    # Email ProtonMail SMTP
    protonmail_smtp_host: str = "smtp.protonmail.ch"
    protonmail_smtp_port: int = 587
    protonmail_smtp_user: str = ""
    protonmail_smtp_password: str = ""
    protonmail_from_name: str = "CodeNexus"
    protonmail_from_email: str = ""

    # Feature flags
    enable_proxy_rotation: bool = False
    enable_external_enrichment: bool = False

    # App
    log_level: str = "INFO"
    environment: str = "development"

    # Auth JWT
    jwt_secret: str = "change-me-in-production"
    jwt_algorithm: str = "HS256"
    # Durée de vie du JWT — renouvellement silencieux côté frontend via POST /auth/refresh
    jwt_expire_hours: int = 2
    # Documentaire (inactivité max avant de ne plus renouveler) — logique principale côté client
    jwt_inactivity_minutes: int = 60

    # Intégration CrmNexus (révocation côté serveur) — mêmes noms / même défaut local que le proxy Next
    # (`frontend/app/api/crm-integration/*/route.ts` → INTEGRATION_CRM_BASE_URL ?? http://127.0.0.1:3100)
    integration_crm_base_url: str = "http://127.0.0.1:3100"
    integration_api_key: str = ""

    # Webhook entrant CrmNexus → LeadNexus (rafraîchissement dashboards CA) — même machine / loopback recommandé
    leadnexus_webhook_secret: str = ""
    leadnexus_webhook_require_loopback: bool = True

    # AI Agent (Groq) — même nom dans .env : GROQ_API_KEY=gsk_...
    groq_api_key: str = ""
    ai_model_fast: str = "llama-3.1-8b-instant"
    # Un seul modèle pour tout l'agent (économie tokens / coût) — analyse combinée par lead
    ai_model_smart: str = "llama-3.1-8b-instant"
    # True = 2e appel Groq pour juger si l'email est prospectable (coûteux à grande échelle)
    ai_validate_email_with_groq: bool = False


@lru_cache
def get_settings() -> Settings:
    return Settings()

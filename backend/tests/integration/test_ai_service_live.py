"""
Tests d'intégration réels contre l'API Groq (synthèse + email structurés).

Prérequis :
  - Clé valide dans ``backend/.env`` (``GROQ_API_KEY=gsk_...`` une vraie clé, pas le texte littéral ``gsk_...``).
  - Ne pas faire ``export GROQ_API_KEY=gsk_...`` (placeholder doc) : ça écrase le ``.env`` et provoque un 401.

Lancement :
  cd backend && uv run python -m pytest tests/integration/test_ai_service_live.py -v -s -m live_groq

Ou depuis la racine du dépôt : ``./scripts/run_ai_live_tests.sh``
Ou depuis backend : ``./run_live_groq_tests.sh``

-s  : affiche les logs / print dans la console
-m live_groq : uniquement ces tests
"""
from __future__ import annotations

import json
import logging
import os
from typing import Any

import pytest

from db.base import utcnow
from db.models.lead import Lead
from services.ai_service import EMAIL_FALLBACK_DETECTION_SNIPPET, analyze_lead_with_ai

pytestmark = [pytest.mark.integration, pytest.mark.live_groq]


def _require_groq_key() -> None:
    if not os.environ.get("GROQ_API_KEY", "").strip():
        pytest.skip("Définir GROQ_API_KEY pour les tests live Groq")


def _make_lead_boulangerie() -> Lead:
    url = "https://www.boulangerie-integration-test.fr"
    return Lead(
        id=990_001,
        url=url,
        url_hash=Lead.compute_hash(url),
        final_url=url,
        company_name="Boulangerie Intégration Test",
        emails=["contact@boulangerie-integration-test.fr"],
        primary_email="contact@boulangerie-integration-test.fr",
        phones=[],
        primary_phone=None,
        address="12 rue du Four, 69001 Lyon",
        country="France",
        social_links={"facebook": "https://facebook.com/example"},
        sector="Boulangerie & Alimentation",
        detected_tech=["WordPress", "PHP"],
        meta_description="Pain au levain et viennoiseries artisanales à Lyon. Commande en ligne.",
        quality_score=7.8,
        category_id=None,
        status="nc",
        source="pytest_live",
        scraped_at=None,
        notes="Lead fictif pour test d'intégration IA.",
        is_manual=False,
        is_favorite=False,
        created_at=utcnow(),
        updated_at=utcnow(),
    )


def _make_lead_sparse() -> Lead:
    """Peu de champs renseignés (comme en base réelle)."""
    url = "https://sparse-lead-test.example.net"
    return Lead(
        id=990_002,
        url=url,
        url_hash=Lead.compute_hash(url),
        final_url=None,
        company_name=None,
        emails=[],
        primary_email=None,
        phones=[],
        primary_phone=None,
        address=None,
        country=None,
        social_links={},
        sector=None,
        detected_tech=[],
        meta_description=None,
        quality_score=4.0,
        category_id=None,
        status="nc",
        source=None,
        scraped_at=None,
        notes=None,
        is_manual=False,
        is_favorite=False,
        created_at=utcnow(),
        updated_at=utcnow(),
    )


def _log_result(title: str, data: dict[str, Any], caplog: pytest.LogCaptureFixture) -> None:
    """Affiche un résumé lisible (pytest -s) + log INFO."""
    safe: dict[str, Any] = {}
    for k, v in data.items():
        if k == "email_body" and isinstance(v, str) and len(v) > 400:
            safe[k] = v[:400] + "… [tronqué pour log]"
        else:
            safe[k] = v
    block = json.dumps(safe, ensure_ascii=False, indent=2)
    print(f"\n{'=' * 60}\n{title}\n{'=' * 60}\n{block}\n")
    logging.getLogger("leadsqg.ai.tests").info("%s\n%s", title, block)


@pytest.mark.asyncio
async def test_analyze_lead_with_ai_live_riche(caplog: pytest.LogCaptureFixture) -> None:
    """Appel réel : lead riche → synthèse + email (si email valide)."""
    _require_groq_key()
    caplog.set_level(logging.INFO)

    lead = _make_lead_boulangerie()
    result = await analyze_lead_with_ai(lead)

    assert "synthesis" in result
    assert "issues" in result
    assert isinstance(result["issues"], list)
    assert len(result.get("synthesis") or "") >= 10

    _log_result("Résultat LIVE — lead riche", result, caplog)

    assert result.get("email_skipped") is False
    assert result.get("email_subject")
    assert result.get("email_body")
    assert "Bonjour" in (result.get("email_body") or "")
    assert "Code Nexus" in (result.get("email_body") or "") or "codenexus" in (
        result.get("email_body") or ""
    ).lower()


@pytest.mark.asyncio
async def test_analyze_lead_with_ai_live_sparse(caplog: pytest.LogCaptureFixture) -> None:
    """Lead pauvre (peu de champs) : vérifie que le pipeline répond sans planter."""
    _require_groq_key()
    caplog.set_level(logging.INFO)

    lead = _make_lead_sparse()
    result = await analyze_lead_with_ai(lead)

    # Sans primary_email, pas de filtre evaluate_email ; l'email de prospection est quand même généré (cible générique).
    assert result.get("email_skipped") is False

    _log_result("Résultat LIVE — lead sparse", result, caplog)

    assert len(result.get("synthesis") or "") >= 5
    assert result.get("email_subject")
    assert result.get("email_body")


@pytest.mark.asyncio
async def test_analyze_lead_pas_de_fallback_generique(
    caplog: pytest.LogCaptureFixture,
) -> None:
    """
    Vérifie que l'email généré n'est pas le template hardcodé (intro fallback).
    Si l'API échoue, ce test échoue — c'est voulu en CI avec clé valide.
    """
    _require_groq_key()
    caplog.set_level(logging.INFO)

    lead = _make_lead_boulangerie()
    result = await analyze_lead_with_ai(lead)

    body = result.get("email_body") or ""

    _log_result(
        "Anti-fallback check",
        {
            "email_body_preview": body[:500],
            "fallback_detected": EMAIL_FALLBACK_DETECTION_SNIPPET in body,
        },
        caplog,
    )

    assert EMAIL_FALLBACK_DETECTION_SNIPPET not in body, (
        "L'email semble être le fallback hardcodé — parsing / structured output à vérifier."
    )

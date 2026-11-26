"""
Webhook entrant depuis CrmNexus (même machine, sécurisé par secret + option loopback).

Déclenche une diffusion `member_workspace` pour que les dashboards membre revalident
notamment le CA (`crm-paid-revenue` via SWR).
"""
from __future__ import annotations

import logging
import secrets
from typing import Any

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from app.config import get_settings
from services.member_workspace_broadcast import broadcast_member_workspace

logger = logging.getLogger("leadsqg.crm_webhook")

router = APIRouter(prefix="/webhooks", tags=["webhooks-crm"])


class CrmNexusWebhookBody(BaseModel):
    """Payload optionnel — audit / logs ; l’invalidation cache est globale."""

    event: str = Field(default="invoice.revenue_changed", description="Type d’événement métier")
    company_id: str | None = Field(default=None, alias="companyId")
    invoice_id: str | None = Field(default=None, alias="invoiceId")
    reason: str | None = Field(default=None, description="Détail libre pour logs")

    model_config = {"populate_by_name": True}


def _client_host(request: Request) -> str | None:
    if request.client is None:
        return None
    return request.client.host


def _is_loopback(host: str | None) -> bool:
    if not host:
        return False
    h = host.strip().lower()
    if h in ("127.0.0.1", "::1", "localhost"):
        return True
    # IPv4 mappée IPv6
    if h.startswith("127."):
        return True
    return False


def _extract_secret(request: Request) -> str:
    x = request.headers.get("x-webhook-secret") or request.headers.get("X-Webhook-Secret")
    if x and x.strip():
        return x.strip()
    auth = request.headers.get("authorization") or request.headers.get("Authorization") or ""
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return ""


def _secrets_match(provided: str, expected: str) -> bool:
    if not expected or len(expected) < 16:
        return False
    if not provided:
        return False
    return secrets.compare_digest(provided, expected)


@router.post("/crm-nexus")
async def crm_nexus_webhook(request: Request) -> dict[str, Any]:
    """
    Appelé par CrmNexus après mutation de factures client impactant le CA agrégé.

    Sécurité (local) :
    - `LEADNEXUS_WEBHOOK_SECRET` (≥ 16 caractères), header `X-Webhook-Secret` ou `Authorization: Bearer …`
    - Si `LEADNEXUS_WEBHOOK_REQUIRE_LOOPBACK=true` (défaut) : refus si l’hôte TCP source n’est pas loopback.
    """
    settings = get_settings()
    configured = (settings.leadnexus_webhook_secret or "").strip()
    if not configured or len(configured) < 16:
        raise HTTPException(status_code=404, detail="Not found")

    if settings.leadnexus_webhook_require_loopback:
        host = _client_host(request)
        if not _is_loopback(host):
            logger.warning("crm_nexus_webhook rejected: non-loopback host=%s", host)
            raise HTTPException(status_code=403, detail="Forbidden")

    provided = _extract_secret(request)
    if not _secrets_match(provided, configured):
        logger.warning("crm_nexus_webhook rejected: invalid secret")
        raise HTTPException(status_code=403, detail="Forbidden")

    try:
        raw = await request.json()
        if not isinstance(raw, dict):
            raw = {}
    except Exception:
        raw = {}
    body = CrmNexusWebhookBody.model_validate(raw)
    payload = body.model_dump(by_alias=True, exclude_none=True)
    logger.info(
        "crm_nexus_webhook ok event=%s companyId=%s invoiceId=%s",
        payload.get("event"),
        payload.get("companyId"),
        payload.get("invoiceId"),
    )
    await broadcast_member_workspace("crm_revenue", company_id=body.company_id)
    return {"ok": True, "reason": "crm_revenue"}

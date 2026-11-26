"""
Diffusion WebSocket + SSE vers les clients espace membre (sync globale).
"""
from __future__ import annotations

import logging

from app.api.websocket import member_workspace_manager, member_workspace_sse_manager

logger = logging.getLogger("leadsqg.ws.member")


async def broadcast_member_workspace(reason: str, *, company_id: str | None = None) -> None:
    """Notifie tous les navigateurs connectés (rôles workspace) qu’une donnée membre a changé.

    Pour `crm_revenue`, `company_id` permet au client de ne revalider le CA que si l’utilisateur
    est rattaché à cette entreprise CrmNexus (voir webhook `POST /webhooks/crm-nexus`).
    """
    payload: dict = {"reason": reason}
    if company_id and str(company_id).strip():
        payload["companyId"] = str(company_id).strip()
    try:
        await member_workspace_manager.broadcast("member_workspace", payload)
    except Exception as exc:
        logger.warning("member_workspace WS broadcast failed (%s): %s", reason, exc)
    try:
        await member_workspace_sse_manager.broadcast("member_workspace", payload)
    except Exception as exc:
        logger.warning("member_workspace SSE broadcast failed (%s): %s", reason, exc)

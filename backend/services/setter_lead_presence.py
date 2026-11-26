"""
Présence temps réel : quel collaborateur consulte la fiche d'un lead base (id leads.id).
Diffusé sur WebSocket /ws/member et SSE /member/events.
Chaque entrée porte un rôle générique « setter » ou « closer » (pas de nom affiché).
"""
from __future__ import annotations

import logging

from app.api.websocket import member_workspace_manager, member_workspace_sse_manager

logger = logging.getLogger("leadsqg.presence")

# user_id -> (base_lead_id, viewer_role, activity)
# viewer_role ∈ {"setter", "closer"} ; activity ∈ {"view", "classify"}
_presence: dict[int, tuple[int, str, str]] = {}


def get_viewers_snapshot() -> list[dict]:
    return [
        {"user_id": uid, "base_lead_id": lid, "viewer_role": role, "activity": act}
        for uid, (lid, role, act) in _presence.items()
    ]


async def set_viewing_base_lead(
    user_id: int,
    viewer_role: str,
    base_lead_id: int | None,
    activity: str = "view",
) -> None:
    if base_lead_id is None:
        _presence.pop(user_id, None)
    else:
        _presence[user_id] = (base_lead_id, viewer_role, activity)
    await broadcast_snapshot()


async def broadcast_snapshot() -> None:
    data = {"viewers": get_viewers_snapshot()}
    try:
        await member_workspace_manager.broadcast("setter_lead_presence", data)
    except Exception as exc:
        logger.warning("setter presence WS broadcast failed: %s", exc)
    try:
        await member_workspace_sse_manager.broadcast("setter_lead_presence", data)
    except Exception as exc:
        logger.warning("setter presence SSE broadcast failed: %s", exc)

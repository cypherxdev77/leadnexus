"""
Tableau de bord membre : tâches, marquages prometteur (fenêtre glissante), effectif = COUNT en base.
"""
from __future__ import annotations

import asyncio
import json
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import case, distinct, func, or_, select

from app.api.websocket import member_workspace_sse_manager
from app.auth import decode_access_token
from app.auth_deps import (
    ROLE_MEMBER,
    get_current_user,
    is_closer_role,
    is_pure_closer_role,
    is_setter_closer_role,
    is_workspace_non_admin,
)
from app.dependencies import DBSession
from db.session import AsyncSessionLocal
from db.base import utcnow
from db.models.member_classement import MemberLeadClassification
from db.models.user import User
from db.models.user_performance import UserPerformance
from services.member_productivity_service import count_prometteur_marks_since, count_task_columns
from services.setter_lead_presence import get_viewers_snapshot, set_viewing_base_lead

router = APIRouter(prefix="/member", tags=["member-dashboard"])

WINDOW_MINUTES = 60


class ViewingLeadBody(BaseModel):
    """Id du lead en base centrale (`leads.id`), ou null pour effacer la présence."""

    base_lead_id: int | None = None
    activity: Literal["view", "classify"] = "view"


class TaskStatsOut(BaseModel):
    todo: int
    doing: int
    done: int


class ProductivityOut(BaseModel):
    """Débit horaire = marquages « prometteur » (événements `entered`) sur la fenêtre."""

    window_minutes: int
    marks_last_hour: int
    marks_per_hour: float


class PerformancePersistedOut(BaseModel):
    """Cumul des marquages prometteur (+1 à chaque passage en prometteur, jamais à la suppression)."""

    total_marks_prometteur: int


class CrmExportSummaryOut(BaseModel):
    """Fiches « À closer » attribuées au closer — workflow envoi CrmNexus."""

    pending: int
    sent: int
    realignement: int
    revoked: int


class MemberDashboardOut(BaseModel):
    tasks: TaskStatsOut
    productivity: ProductivityOut
    # Effectif actuel : fiches en « prometteur » (COUNT SQL, aligné sur la vérité en base).
    prometteur_active_count: int
    performance: PerformancePersistedOut
    crm_export: CrmExportSummaryOut | None = None


def _pm_display_key():
    return case(
        (MemberLeadClassification.source_lead_id.isnot(None), MemberLeadClassification.source_lead_id),
        else_=-MemberLeadClassification.id,
    )


async def _count_prometteur_classifications(db: DBSession, user: User) -> int:
    """Une entrée par lead source (aligné sur les listes / compteurs classement)."""
    role = getattr(user, "role", None) or ROLE_MEMBER
    key = _pm_display_key()
    if is_pure_closer_role(role):
        # Aligné sur les listes classement : pas de fiche déjà « envoyée CRM » dans le pool.
        q = select(func.count(distinct(key))).where(
            MemberLeadClassification.filtre == "prometteur",
            MemberLeadClassification.crm_export_status != "sent",
            MemberLeadClassification.deleted_at.is_(None),
            MemberLeadClassification.assigned_closer_id == user.id,
        )
    elif is_setter_closer_role(role):
        # Même périmètre que GET /member/classement?filtre=prometteur (pool global closer).
        q = select(func.count(distinct(key))).where(
            MemberLeadClassification.filtre == "prometteur",
            MemberLeadClassification.crm_export_status != "sent",
            MemberLeadClassification.deleted_at.is_(None),
            or_(
                MemberLeadClassification.assigned_closer_id.is_(None),
                MemberLeadClassification.assigned_closer_id == user.id,
            ),
        )
    else:
        # Setter / member : même périmètre que GET /member/classement/counts (prometteur hors CRM envoyé).
        q = select(func.count(distinct(key))).where(
            MemberLeadClassification.user_id == user.id,
            MemberLeadClassification.filtre == "prometteur",
            MemberLeadClassification.crm_export_status != "sent",
            MemberLeadClassification.deleted_at.is_(None),
        )
    r = await db.execute(q)
    return int(r.scalar_one() or 0)


async def _crm_export_counts_for_closer(db: DBSession, closer_id: int) -> CrmExportSummaryOut:
    m = MemberLeadClassification

    async def _cnt(status: str) -> int:
        q = select(func.count()).select_from(m).where(
            m.deleted_at.is_(None),
            m.filtre == "prometteur",
            m.assigned_closer_id == closer_id,
            m.crm_export_status == status,
        )
        r = await db.execute(q)
        return int(r.scalar_one() or 0)

    return CrmExportSummaryOut(
        pending=await _cnt("pending"),
        sent=await _cnt("sent"),
        realignement=await _cnt("realignement"),
        revoked=await _cnt("revoked"),
    )


@router.post("/presence/viewing-lead")
async def post_viewing_lead(body: ViewingLeadBody, user: User = Depends(get_current_user)):
    """Déclare qu’un collaborateur consulte (ou non) la fiche d’un lead base — les autres voient la ligne surlignée (rôle générique, sans nom)."""
    role = getattr(user, "role", None) or ROLE_MEMBER
    if not is_workspace_non_admin(role):
        raise HTTPException(status_code=403, detail="Accès refusé.")
    viewer_role = "closer" if is_closer_role(role) else "setter"
    activity = body.activity if body.base_lead_id is not None else "view"
    await set_viewing_base_lead(user.id, viewer_role, body.base_lead_id, activity)
    return {"ok": True}


@router.get("/events")
async def member_events_sse(
    authorization: str | None = Header(default=None),
):
    """SSE stream — notifie le client quand l'espace membre change (sync cross-onglets/comptes).

    NOTE: on n'utilise PAS Depends(get_current_user) ici car FastAPI maintient les dépendances
    générateurs (get_db) ouvertes pendant toute la durée de la réponse. Pour un flux SSE infini,
    chaque connexion monopoliserait une connexion du pool → épuisement rapide (pool_size+overflow=25).
    On effectue la vérification JWT + rôle avec une session éphémère immédiatement libérée avant
    de démarrer le flux.
    """
    if not authorization or not authorization.startswith("Bearer "):
        return StreamingResponse(iter([]), status_code=401)
    token = authorization.removeprefix("Bearer ").strip()
    user_id = decode_access_token(token)
    if not user_id:
        return StreamingResponse(iter([]), status_code=401)

    async with AsyncSessionLocal() as _session:
        _user = await _session.get(User, int(user_id))
        if not _user:
            return StreamingResponse(iter([]), status_code=401)
        role = getattr(_user, "role", None) or ROLE_MEMBER
    # La connexion est maintenant relâchée dans le pool — le flux SSE commence sans la tenir.

    if not is_workspace_non_admin(role):
        return StreamingResponse(iter([]), status_code=403)

    queue = member_workspace_sse_manager.connect()

    async def event_stream():
        try:
            yield ": connected\n\n"
            snap = json.dumps({
                "type": "setter_lead_presence",
                "data": {"viewers": get_viewers_snapshot()},
                "timestamp": datetime.now(timezone.utc).isoformat(),
            })
            yield f"data: {snap}\n\n"
            while True:
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=25)
                    yield f"data: {msg}\n\n"
                except asyncio.TimeoutError:
                    yield ": ping\n\n"
        except asyncio.CancelledError:
            pass
        finally:
            member_workspace_sse_manager.disconnect(queue)

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/dashboard", response_model=MemberDashboardOut)
async def get_member_dashboard(
    db: DBSession,
    user: User = Depends(get_current_user),
):
    now = utcnow()
    since = now - timedelta(minutes=WINDOW_MINUTES)

    tasks = await count_task_columns(db, user.id)

    marks_me = await count_prometteur_marks_since(db, user_id=user.id, since=since)

    prom_active = await _count_prometteur_classifications(db, user)

    perf_row = await db.get(UserPerformance, user.id)
    total_marks = perf_row.lifetime_prometteur_enters if perf_row else 0

    hours = WINDOW_MINUTES / 60.0
    role = getattr(user, "role", None) or ROLE_MEMBER
    crm_export: CrmExportSummaryOut | None = None
    if is_closer_role(role):
        crm_export = await _crm_export_counts_for_closer(db, user.id)
    return MemberDashboardOut(
        tasks=TaskStatsOut(
            todo=tasks["todo"],
            doing=tasks["doing"],
            done=tasks["done"],
        ),
        productivity=ProductivityOut(
            window_minutes=WINDOW_MINUTES,
            marks_last_hour=marks_me,
            marks_per_hour=round(marks_me / hours, 4) if hours else 0.0,
        ),
        prometteur_active_count=prom_active,
        performance=PerformancePersistedOut(
            total_marks_prometteur=total_marks,
        ),
        crm_export=crm_export,
    )

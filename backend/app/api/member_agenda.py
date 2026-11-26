"""
Agenda membre : liste des RDV créés par l’utilisateur sur une plage de dates.
"""
from __future__ import annotations

from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from app.auth_deps import get_current_user
from app.dependencies import DBSession
from db.base import utcnow
from db.models.user import User
from db.repositories.lead_repo import (
    delete_lead_appointment,
    get_member_appointment_for_user,
    list_user_appointments_in_range,
)
from app.schemas.lead import LeadAppointmentResponse
from services.member_workspace_broadcast import broadcast_member_workspace

router = APIRouter(prefix="/member", tags=["member-agenda"])


def _to_out(ap) -> LeadAppointmentResponse:
    company = ap.lead.company_name if getattr(ap, "lead", None) else None
    return LeadAppointmentResponse(
        id=ap.id,
        lead_id=ap.lead_id,
        user_id=ap.user_id,
        scheduled_at=ap.scheduled_at,
        duration_minutes=ap.duration_minutes,
        notes=ap.notes,
        meeting_link=ap.meeting_link,
        status=ap.status,
        created_at=ap.created_at,
        updated_at=ap.updated_at,
        lead_company_name=company,
    )


@router.get("/appointments", response_model=list[LeadAppointmentResponse])
async def list_my_appointments(
    db: DBSession,
    user: User = Depends(get_current_user),
    date_from: datetime | None = Query(None, description="Début (ISO), défaut : début du mois"),
    date_to: datetime | None = Query(None, description="Fin exclusive (ISO), défaut : +60 jours"),
):
    now = utcnow()
    start = date_from
    end = date_to
    if start is None:
        start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    if end is None:
        end = start + timedelta(days=60)
    rows = await list_user_appointments_in_range(db, user.id, start, end)
    return [_to_out(a) for a in rows]


@router.get("/appointments/{appointment_id}", response_model=LeadAppointmentResponse)
async def get_my_appointment(
    appointment_id: int,
    db: DBSession,
    user: User = Depends(get_current_user),
):
    """Détail d’un RDV créé par l’utilisateur (accès refusé aux RDV d’un autre membre)."""
    ap = await get_member_appointment_for_user(db, appointment_id=appointment_id, user_id=user.id)
    if not ap:
        raise HTTPException(status_code=404, detail="Rendez-vous introuvable")
    return _to_out(ap)


@router.delete("/appointments/{appointment_id}", status_code=204)
async def delete_my_appointment(
    appointment_id: int,
    db: DBSession,
    user: User = Depends(get_current_user),
):
    """Supprime un RDV créé par l’utilisateur (même règle d’accès que GET)."""
    ap = await get_member_appointment_for_user(db, appointment_id=appointment_id, user_id=user.id)
    if not ap:
        raise HTTPException(status_code=404, detail="Rendez-vous introuvable")
    await delete_lead_appointment(db, appointment_id)
    await broadcast_member_workspace("appointment")

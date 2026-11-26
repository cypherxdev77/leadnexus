"""
Module: app/api/leads
Description: Endpoints REST CRUD pour les leads. Filtres, pagination, gestion des tags, stats.
"""
from __future__ import annotations
import csv
import io
import math
from dataclasses import replace
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from app.auth_deps import get_current_user, get_current_user_optional
from app.dependencies import DBSession
from db.models.user import User
from services.lead_pipeline import assert_valid_transition
from services.member_workspace_broadcast import broadcast_member_workspace
from app.schemas.lead import (
    LeadCreate,
    LeadUpdate,
    LeadResponse,
    LeadListResponse,
    LeadStatsResponse,
    LeadStatusEventResponse,
    LeadAppointmentCreate,
    LeadAppointmentPatch,
    LeadAppointmentResponse,
)
from db.repositories.lead_repo import (
    create_lead as db_create_lead,
    get_lead,
    get_leads,
    get_all_active_classified_source_lead_ids,
    update_lead as db_update_lead,
    delete_lead,
    add_tag_to_lead,
    remove_tag_from_lead,
    get_lead_stats,
    log_lead_status_event,
    list_lead_status_events,
    list_lead_appointments,
    create_lead_appointment,
    get_lead_appointment,
    update_lead_appointment,
    delete_lead_appointment,
    LeadCreate as DBLeadCreate,
    LeadUpdate as DBLeadUpdate,
    LeadFilters,
)
from scraping.normalizer import compute_url_hash
from db.repositories.lead_repo import UNSET as _UNSET

router = APIRouter(prefix="/leads", tags=["leads"])


@router.get("/stats", response_model=LeadStatsResponse)
async def get_stats(db: DBSession):
    return await get_lead_stats(db)


def _lead_filters_from_query(
    *,
    search: str | None,
    sector: str | None,
    country: str | None,
    status: str | None,
    score_min: float | None,
    score_max: float | None,
    category_id: int | None,
    tag_id: int | None,
    tag_id_extra: int | None,
    is_manual: bool | None,
    is_favorite: bool | None,
    order_by: str | None,
    email_domain: str | None,
    url_contains: str | None,
    has_phone: bool | None,
    has_email: bool | None,
    only_status_new: bool | None,
    never_emailed: bool | None,
    closing_funnel: str | None,
    phone_eu_only: bool | None,
) -> LeadFilters:
    return LeadFilters(
        search=search,
        sector=sector,
        country=country,
        status=status,
        score_min=score_min,
        score_max=score_max,
        category_id=category_id,
        tag_ids=list(
            dict.fromkeys(x for x in [tag_id, tag_id_extra] if x is not None)
        ),
        is_manual=is_manual,
        is_favorite=is_favorite,
        order_by=order_by if order_by in ("score", "created_at") else "score",
        email_domain=email_domain,
        url_contains=url_contains,
        has_phone=has_phone,
        has_email=has_email,
        only_status_new=only_status_new,
        never_emailed=never_emailed,
        closing_funnel=closing_funnel,
        phone_eu_only=phone_eu_only,
    )


@router.get("", response_model=LeadListResponse)
async def list_leads(
    db: DBSession,
    page: int = Query(1, ge=1),
    size: int = Query(50, ge=1, le=500, description="Taille de page (max 500 pour éviter les timeouts)"),
    search: str | None = None,
    sector: str | None = None,
    country: str | None = None,
    status: str | None = None,
    score_min: float | None = Query(None, ge=0, le=10),
    score_max: float | None = Query(None, ge=0, le=10),
    category_id: int | None = None,
    tag_id: int | None = None,
    tag_id_extra: int | None = Query(None, description="2e tag (ET) — ex. qualification + suivi manuel"),
    is_manual: bool | None = None,
    is_favorite: bool | None = None,
    order_by: str | None = Query(None, description="score (défaut) ou created_at (derniers)"),
    email_domain: str | None = Query(None, description="Filtre domaine email (ex. gmail.com)"),
    url_contains: str | None = Query(None, description="Sous-chaîne dans l’URL du site"),
    has_phone: bool | None = Query(None, description="Uniquement avec numéro de téléphone"),
    phone_eu_only: bool | None = Query(
        None,
        description="Uniquement si au moins un numéro est attribué à l’Union européenne (indicatif pays UE).",
    ),
    has_email: bool | None = Query(None, description="Uniquement avec au moins une adresse email"),
    only_status_new: bool | None = Query(None, description="Uniquement statut « nc » (non contacté)"),
    never_emailed: bool | None = Query(None, description="Aucun envoi de campagne enregistré (sent_at) pour ce lead"),
    closing_funnel: str | None = Query(
        None,
        description="Filtre closing : rdv_pose | rdv_termine | assigne_closer | finalise_closer",
    ),
    exclude_in_my_classement: bool = Query(
        False,
        description="Exclure les leads base déjà présents dans une fiche de classement active (n’importe quel setter ; JWT requis).",
    ),
    user: User | None = Depends(get_current_user_optional),
):
    filters = _lead_filters_from_query(
        search=search,
        sector=sector,
        country=country,
        status=status,
        score_min=score_min,
        score_max=score_max,
        category_id=category_id,
        tag_id=tag_id,
        tag_id_extra=tag_id_extra,
        is_manual=is_manual,
        is_favorite=is_favorite,
        order_by=order_by,
        email_domain=email_domain,
        url_contains=url_contains,
        has_phone=has_phone,
        has_email=has_email,
        only_status_new=only_status_new,
        never_emailed=never_emailed,
        closing_funnel=closing_funnel,
        phone_eu_only=phone_eu_only,
    )
    if exclude_in_my_classement:
        if user is None:
            raise HTTPException(
                status_code=401,
                detail="Authentification requise pour exclure les leads déjà dans votre classement.",
            )
        ids = await get_all_active_classified_source_lead_ids(db)
        filters = replace(filters, exclude_lead_ids=ids or None)
    leads, total = await get_leads(db, filters, page, size)
    pages = math.ceil(total / size) if total > 0 else 1
    return LeadListResponse(
        items=[LeadResponse.model_validate(ld) for ld in leads],
        total=total, page=page, pages=pages,
    )


@router.get("/export")
async def export_leads_csv(
    db: DBSession,
    search: str | None = None,
    sector: str | None = None,
    country: str | None = None,
    status: str | None = None,
    score_min: float | None = Query(None, ge=0, le=10),
    score_max: float | None = Query(None, ge=0, le=10),
    category_id: int | None = None,
    tag_id: int | None = None,
    tag_id_extra: int | None = None,
    is_manual: bool | None = None,
    is_favorite: bool | None = None,
    order_by: str | None = Query(None),
    email_domain: str | None = None,
    url_contains: str | None = None,
    has_phone: bool | None = None,
    phone_eu_only: bool | None = Query(None, description="Même filtre que GET /leads"),
    has_email: bool | None = None,
    only_status_new: bool | None = None,
    never_emailed: bool | None = None,
    closing_funnel: str | None = Query(None, description="Filtre closing (même valeurs que GET /leads)"),
    limit: int = Query(50000, ge=1, le=100000, description="Nombre max de lignes exportées"),
):
    """Export CSV avec les mêmes filtres que la liste (limite configurable)."""
    filters = _lead_filters_from_query(
        search=search,
        sector=sector,
        country=country,
        status=status,
        score_min=score_min,
        score_max=score_max,
        category_id=category_id,
        tag_id=tag_id,
        tag_id_extra=tag_id_extra,
        is_manual=is_manual,
        is_favorite=is_favorite,
        order_by=order_by,
        email_domain=email_domain,
        url_contains=url_contains,
        has_phone=has_phone,
        has_email=has_email,
        only_status_new=only_status_new,
        never_emailed=never_emailed,
        closing_funnel=closing_funnel,
        phone_eu_only=phone_eu_only,
    )

    batch = 2000
    header = [
        "id",
        "company_name",
        "url",
        "primary_email",
        "emails",
        "primary_phone",
        "phones",
        "sector",
        "country",
        "quality_score",
        "status",
        "category",
        "tags",
        "created_at",
    ]

    async def generate():
        out = io.StringIO()
        w = csv.writer(out)
        w.writerow(header)
        yield out.getvalue().encode("utf-8-sig")

        exported = 0
        page = 1
        while exported < limit:
            take = min(batch, limit - exported)
            leads, _total = await get_leads(db, filters, page, take)
            if not leads:
                break
            chunk = io.StringIO()
            cw = csv.writer(chunk)
            for ld in leads:
                tag_names = ";".join(t.name for t in ld.tags)
                cat = ld.category.name if ld.category else ""
                cw.writerow(
                    [
                        ld.id,
                        ld.company_name or "",
                        ld.url,
                        ld.primary_email or "",
                        ";".join(ld.emails or []),
                        ld.primary_phone or "",
                        ";".join(ld.phones or []),
                        ld.sector or "",
                        ld.country or "",
                        ld.quality_score,
                        ld.status,
                        cat,
                        tag_names,
                        ld.created_at.isoformat() if ld.created_at else "",
                    ]
                )
                exported += 1
                if exported >= limit:
                    break
            yield chunk.getvalue().encode("utf-8")
            if len(leads) < take or exported >= limit:
                break
            page += 1

    return StreamingResponse(
        generate(),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="leads_export.csv"',
            "Cache-Control": "no-store",
        },
    )


@router.post("", response_model=LeadResponse, status_code=201)
async def create_lead_manual(data: LeadCreate, db: DBSession):
    url_hash = compute_url_hash(data.url)
    lead_data = DBLeadCreate(
        url=data.url, url_hash=url_hash, company_name=data.company_name,
        primary_email=data.primary_email,
        emails=[data.primary_email] if data.primary_email else [],
        primary_phone=data.primary_phone,
        phones=[data.primary_phone] if data.primary_phone else [],
        address=data.address, notes=data.notes, category_id=data.category_id,
        sector=data.sector, is_manual=True, source="manual",
    )
    lead = await db_create_lead(db, lead_data)
    # Re-fetcher avec selectinload des relations (tags, category) pour éviter le lazy-load hors contexte async
    lead = await get_lead(db, lead.id) or lead
    await broadcast_member_workspace("lead")
    return LeadResponse.model_validate(lead)


def _status_event_to_response(ev) -> LeadStatusEventResponse:
    from db.models.lead_status_event import LeadStatusEvent as _E

    assert isinstance(ev, _E)
    uname = ev.user.name if getattr(ev, "user", None) else None
    return LeadStatusEventResponse(
        id=ev.id,
        lead_id=ev.lead_id,
        from_status=ev.from_status,
        to_status=ev.to_status,
        note=ev.note,
        created_at=ev.created_at,
        user_name=uname,
    )


def _appointment_to_response(ap, company: str | None = None) -> LeadAppointmentResponse:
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


@router.get("/{lead_id}/status-events", response_model=list[LeadStatusEventResponse])
async def list_lead_status_events_endpoint(lead_id: int, db: DBSession):
    lead = await get_lead(db, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    events = await list_lead_status_events(db, lead_id)
    return [_status_event_to_response(ev) for ev in events]


@router.get("/{lead_id}/appointments", response_model=list[LeadAppointmentResponse])
async def list_lead_appointments_endpoint(lead_id: int, db: DBSession):
    lead = await get_lead(db, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    aps = await list_lead_appointments(db, lead_id)
    name = lead.company_name
    return [_appointment_to_response(a, name) for a in aps]


@router.post("/{lead_id}/appointments", response_model=LeadAppointmentResponse, status_code=201)
async def create_appointment_endpoint(
    lead_id: int,
    data: LeadAppointmentCreate,
    db: DBSession,
    user: User = Depends(get_current_user),
):
    lead = await get_lead(db, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    ap = await create_lead_appointment(
        db,
        lead_id=lead_id,
        user_id=user.id,
        scheduled_at=data.scheduled_at,
        duration_minutes=data.duration_minutes,
        notes=data.notes,
        meeting_link=data.meeting_link,
        status=data.status,
    )
    if data.set_lead_status_rdv and lead.status != "rdv":
        assert_valid_transition(lead.status, "rdv")
        old = lead.status
        await db_update_lead(
            db,
            lead_id,
            DBLeadUpdate(status="rdv"),
        )
        await log_lead_status_event(
            db,
            lead_id,
            old,
            "rdv",
            user.id,
            note=(data.notes.strip() if data.notes else None) or "RDV planifié",
        )
    await db.refresh(ap)
    lead2 = await get_lead(db, lead_id)
    await broadcast_member_workspace("appointment")
    return _appointment_to_response(ap, lead2.company_name if lead2 else None)


@router.patch("/{lead_id}/appointments/{appointment_id}", response_model=LeadAppointmentResponse)
async def patch_appointment_endpoint(
    lead_id: int,
    appointment_id: int,
    data: LeadAppointmentPatch,
    db: DBSession,
    user: User = Depends(get_current_user),
):
    ap = await get_lead_appointment(db, appointment_id)
    if not ap or ap.lead_id != lead_id:
        raise HTTPException(status_code=404, detail="Rendez-vous introuvable")
    if ap.user_id is not None and ap.user_id != user.id:
        raise HTTPException(status_code=403, detail="Accès refusé")
    fields = data.model_fields_set
    ap2 = await update_lead_appointment(
        db,
        appointment_id,
        scheduled_at=data.scheduled_at if "scheduled_at" in fields else None,
        duration_minutes=data.duration_minutes if "duration_minutes" in fields else None,
        notes=data.notes if "notes" in fields else None,
        meeting_link=data.meeting_link if "meeting_link" in fields else None,
        status=data.status if "status" in fields else None,
    )
    if not ap2:
        raise HTTPException(status_code=404, detail="Rendez-vous introuvable")
    lead = await get_lead(db, lead_id)
    await broadcast_member_workspace("appointment")
    return _appointment_to_response(ap2, lead.company_name if lead else None)


@router.delete("/{lead_id}/appointments/{appointment_id}", status_code=204)
async def delete_appointment_endpoint(
    lead_id: int,
    appointment_id: int,
    db: DBSession,
    user: User = Depends(get_current_user),
):
    ap = await get_lead_appointment(db, appointment_id)
    if not ap or ap.lead_id != lead_id:
        raise HTTPException(status_code=404, detail="Rendez-vous introuvable")
    if ap.user_id is not None and ap.user_id != user.id:
        raise HTTPException(status_code=403, detail="Accès refusé")
    await delete_lead_appointment(db, appointment_id)
    await broadcast_member_workspace("appointment")


@router.get("/{lead_id}", response_model=LeadResponse)
async def get_lead_detail(lead_id: int, db: DBSession):
    lead = await get_lead(db, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    return LeadResponse.model_validate(lead)


@router.patch("/{lead_id}", response_model=LeadResponse)
async def update_lead_partial(
    lead_id: int,
    data: LeadUpdate,
    db: DBSession,
    user: User | None = Depends(get_current_user_optional),
):
    lead = await get_lead(db, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    fields = data.model_fields_set
    old_status = lead.status
    if data.status is not None and data.status != old_status:
        assert_valid_transition(old_status, data.status)
    db_update = DBLeadUpdate(
        company_name=data.company_name,
        primary_email=data.primary_email,
        primary_phone=data.primary_phone,
        address=data.address,
        notes=data.notes,
        status=data.status,
        # Seul category_id peut être None explicite (déassignation)
        category_id=data.category_id if "category_id" in fields else _UNSET,
        quality_score=data.quality_score,
        is_favorite=data.is_favorite,
    )
    lead = await db_update_lead(db, lead_id, db_update)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    if data.status is not None and data.status != old_status:
        tnote = None
        if "transition_note" in fields:
            tnote = (data.transition_note or "").strip() or None
        await log_lead_status_event(
            db,
            lead_id,
            old_status,
            data.status,
            user.id if user else None,
            note=tnote,
        )
    await broadcast_member_workspace("lead")
    return LeadResponse.model_validate(lead)


@router.delete("/{lead_id}", status_code=204)
async def delete_lead_endpoint(lead_id: int, db: DBSession):
    deleted = await delete_lead(db, lead_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Lead not found")
    await broadcast_member_workspace("lead")


@router.post("/{lead_id}/tags/{tag_id}", status_code=204)
async def add_tag_endpoint(lead_id: int, tag_id: int, db: DBSession):
    lead = await get_lead(db, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    await add_tag_to_lead(db, lead_id, tag_id)
    await broadcast_member_workspace("tag")


@router.delete("/{lead_id}/tags/{tag_id}", status_code=204)
async def remove_tag_endpoint(lead_id: int, tag_id: int, db: DBSession):
    await remove_tag_from_lead(db, lead_id, tag_id)
    await broadcast_member_workspace("tag")

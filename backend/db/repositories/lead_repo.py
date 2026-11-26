"""
Module: db/repositories/lead_repo
Description: Toutes les opérations CRUD async sur les leads.
             Filtrage, pagination, gestion des tags.
             Max 500 lignes.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from datetime import datetime
from sqlalchemy import cast, exists, func, select, and_, or_, String
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from db.models.lead import Lead, LeadTag
from db.models.lead_status_event import LeadStatusEvent
from db.models.lead_appointment import LeadAppointment
from db.models.member_classement import MemberLeadClassification
from db.models.tag import Tag
from db.models.email_campaign import EmailSend
from db.models.user import User
from db.base import utcnow
from services.lead_pipeline import legacy_raw_statuses_for_canonical
from services.eu_phone import EU_E164_PREFIXES_FOR_SQL


def _phone_eu_postgresql_condition():
    """Au moins un numéro en format +indicatif UE (PostgreSQL — pas de fonction SQLite)."""
    parts = []
    for p in EU_E164_PREFIXES_FOR_SQL:
        parts.append(Lead.primary_phone.like(f"+{p}%"))
    phones_txt = cast(Lead.phones, String)
    for p in EU_E164_PREFIXES_FOR_SQL:
        parts.append(phones_txt.like(f"%+{p}%"))
    return or_(*parts)


@dataclass
class LeadCreate:
    url: str
    url_hash: str
    company_name: str | None = None
    emails: list[str] = field(default_factory=list)
    primary_email: str | None = None
    phones: list[str] = field(default_factory=list)
    primary_phone: str | None = None
    address: str | None = None
    country: str | None = None
    social_links: dict[str, str] = field(default_factory=dict)
    sector: str | None = None
    detected_tech: list[str] = field(default_factory=list)
    meta_description: str | None = None
    quality_score: float = 0.0
    category_id: int | None = None
    status: str = "nc"
    source: str | None = None
    scraped_at: datetime | None = None
    notes: str | None = None
    is_manual: bool = False
    final_url: str | None = None


@dataclass
class LeadUpdate:
    company_name: str | None = None
    emails: list[str] | None = None
    primary_email: str | None = None
    phones: list[str] | None = None
    primary_phone: str | None = None
    address: str | None = None
    notes: str | None = None
    status: str | None = None
    category_id: object = None  # peut être int | None | _UNSET
    quality_score: float | None = None
    is_favorite: bool | None = None


@dataclass
class LeadFilters:
    search: str | None = None
    sector: str | None = None
    country: str | None = None
    status: str | None = None
    score_min: float | None = None
    score_max: float | None = None
    category_id: int | None = None
    tag_ids: list[int] = field(default_factory=list)
    is_manual: bool | None = None
    is_favorite: bool | None = None
    order_by: str = "score"  # "score" (défaut) ou "created_at" (derniers en premier)
    # Filtre domaine email (ex. gmail.com ou @gmail.com)
    email_domain: str | None = None
    # Sous-chaîne dans l’URL du site (domaine / chemin)
    url_contains: str | None = None
    # Uniquement les leads avec au moins un numéro (primary_phone ou liste phones)
    has_phone: bool | None = None
    # Au moins un email (primary_email ou liste emails JSON non vide)
    has_email: bool | None = None
    # Statut strictement « new » (jamais contactés / aucun changement de statut)
    only_status_new: bool | None = None
    # Aucun envoi de campagne enregistré avec succès (sent_at renseigné) pour ce lead
    never_emailed: bool | None = None
    # IDs de leads base à exclure (ex. déjà présents dans le classement personnel du membre)
    exclude_lead_ids: list[int] | None = None
    # Filtres closing / closers (voir `_build_filter_conditions`)
    closing_funnel: str | None = None
    # Au moins un numéro attribué à l’UE (fonction SQLite `is_eu_phone_lead`)
    phone_eu_only: bool | None = None


async def create_lead(db: AsyncSession, data: LeadCreate) -> Lead:
    lead = Lead(**data.__dict__)
    db.add(lead)
    await db.flush()
    await db.refresh(lead, ["tags"])
    return lead


async def get_lead(db: AsyncSession, lead_id: int) -> Lead | None:
    result = await db.execute(
        select(Lead)
        .options(selectinload(Lead.tags), selectinload(Lead.category))
        .where(Lead.id == lead_id)
    )
    return result.scalar_one_or_none()


async def get_lead_by_hash(db: AsyncSession, url_hash: str) -> Lead | None:
    result = await db.execute(select(Lead).where(Lead.url_hash == url_hash))
    return result.scalar_one_or_none()


async def get_member_classified_source_lead_ids(db: AsyncSession, user_id: int) -> list[int]:
    """IDs des leads base déjà reliés à une fiche de classement active pour cet utilisateur."""
    q = (
        select(MemberLeadClassification.source_lead_id)
        .where(
            MemberLeadClassification.user_id == user_id,
            MemberLeadClassification.deleted_at.is_(None),
            MemberLeadClassification.source_lead_id.isnot(None),
        )
        .distinct()
    )
    r = await db.execute(q)
    return [row[0] for row in r.all() if row[0] is not None]


async def get_all_active_classified_source_lead_ids(db: AsyncSession) -> list[int]:
    """IDs des leads base déjà reliés à une fiche de classement active (n’importe quel collaborateur)."""
    q = (
        select(MemberLeadClassification.source_lead_id)
        .where(
            MemberLeadClassification.deleted_at.is_(None),
            MemberLeadClassification.source_lead_id.isnot(None),
        )
        .distinct()
    )
    r = await db.execute(q)
    return [row[0] for row in r.all() if row[0] is not None]


def _session_dialect_name(db: AsyncSession) -> str:
    bind = db.get_bind()
    if bind is None:
        return "sqlite"
    return bind.dialect.name


async def get_leads(
    db: AsyncSession,
    filters: LeadFilters,
    page: int = 1,
    size: int = 50,
) -> tuple[list[Lead], int]:
    stmt = select(Lead).options(selectinload(Lead.tags), selectinload(Lead.category))
    conditions = _build_filter_conditions(filters, dialect=_session_dialect_name(db))
    if conditions:
        stmt = stmt.where(and_(*conditions))

    count_stmt = select(func.count(Lead.id))
    if conditions:
        count_stmt = count_stmt.where(and_(*conditions))

    total_result = await db.execute(count_stmt)
    total = total_result.scalar_one()

    if filters.order_by == "created_at":
        stmt = stmt.order_by(Lead.created_at.desc(), Lead.id.desc())
    else:
        stmt = stmt.order_by(Lead.quality_score.desc(), Lead.created_at.desc())
    stmt = stmt.offset((page - 1) * size).limit(size)

    result = await db.execute(stmt)
    return list(result.scalars().all()), total


async def count_leads(db: AsyncSession, filters: LeadFilters) -> int:
    """Nombre de leads correspondant aux filtres (sans pagination)."""
    conditions = _build_filter_conditions(filters, dialect=_session_dialect_name(db))
    count_stmt = select(func.count(Lead.id))
    if conditions:
        count_stmt = count_stmt.where(and_(*conditions))
    total_result = await db.execute(count_stmt)
    return int(total_result.scalar_one() or 0)


async def count_base_leads_for_pipeline_status_excluding_classified(
    db: AsyncSession,
    canonical_status: str,
) -> int:
    """
    Nombre de leads base avec ce statut pipeline (y compris alias historiques),
    hors tout lead déjà relié à une fiche de classement active.

    Implémenté en NOT EXISTS (une requête SQL) — évite de charger des milliers d'IDs en Python
    et réduit la contention SQLite sur /member/classement/counts.
    """
    from services.lead_pipeline import legacy_raw_statuses_for_canonical

    statuses = legacy_raw_statuses_for_canonical(canonical_status)
    q = (
        select(func.count(Lead.id))
        .where(Lead.status.in_(statuses))
        .where(
            ~exists(
                select(MemberLeadClassification.id).where(
                    MemberLeadClassification.source_lead_id == Lead.id,
                    MemberLeadClassification.deleted_at.is_(None),
                )
            )
        )
    )
    total_result = await db.execute(q)
    return int(total_result.scalar_one() or 0)


def _build_filter_conditions(filters: LeadFilters, *, dialect: str = "sqlite") -> list:
    conds = []
    if filters.search:
        term = f"%{filters.search}%"
        conds.append(
            Lead.company_name.ilike(term) | Lead.primary_email.ilike(term) | Lead.url.ilike(term)
        )
    if filters.email_domain:
        dom = filters.email_domain.strip().lstrip("@")
        if dom:
            conds.append(Lead.primary_email.ilike(f"%@{dom}"))
    if filters.url_contains:
        u = filters.url_contains.strip()
        if u:
            conds.append(Lead.url.ilike(f"%{u}%"))
    if filters.has_phone is True:
        # SQLite : phones JSON text — « [] » fait 2 caractères ; toute liste non vide est plus longue
        conds.append(
            or_(
                and_(Lead.primary_phone.isnot(None), Lead.primary_phone != ""),
                func.length(Lead.phones) > 2,
            )
        )
    elif filters.has_phone is False:
        conds.append(
            and_(
                or_(Lead.primary_phone.is_(None), Lead.primary_phone == ""),
                func.length(Lead.phones) <= 2,
            )
        )
    if filters.phone_eu_only is True:
        if dialect == "sqlite":
            conds.append(func.is_eu_phone_lead(Lead.primary_phone, Lead.phones) == 1)
        elif dialect in ("postgresql", "postgres"):
            conds.append(_phone_eu_postgresql_condition())
        else:
            raise RuntimeError(
                f"phone_eu_only non supporté pour le dialecte SQL {dialect!r}."
            )
    if filters.has_email is True:
        conds.append(
            or_(
                and_(Lead.primary_email.isnot(None), Lead.primary_email != ""),
                func.length(Lead.emails) > 2,
            )
        )
    elif filters.has_email is False:
        conds.append(
            and_(
                or_(Lead.primary_email.is_(None), Lead.primary_email == ""),
                func.length(Lead.emails) <= 2,
            )
        )
    if filters.sector:
        conds.append(Lead.sector == filters.sector)
    if filters.country:
        conds.append(Lead.country == filters.country)
    if filters.only_status_new is True:
        conds.append(Lead.status.in_(legacy_raw_statuses_for_canonical("nc")))
    elif filters.status:
        conds.append(Lead.status.in_(legacy_raw_statuses_for_canonical(filters.status)))
    if filters.never_emailed is True:
        conds.append(
            ~exists(
                select(EmailSend.id).where(
                    EmailSend.lead_id == Lead.id,
                    EmailSend.sent_at.isnot(None),
                )
            )
        )
    if filters.score_min is not None:
        conds.append(Lead.quality_score >= filters.score_min)
    if filters.score_max is not None:
        conds.append(Lead.quality_score <= filters.score_max)
    if filters.category_id is not None:
        conds.append(Lead.category_id == filters.category_id)
    if filters.is_manual is not None:
        conds.append(Lead.is_manual == filters.is_manual)
    if filters.is_favorite is not None:
        conds.append(Lead.is_favorite == filters.is_favorite)
    for tag_id in filters.tag_ids:
        conds.append(
            exists(
                select(LeadTag.lead_id)
                .where(LeadTag.lead_id == Lead.id, LeadTag.tag_id == tag_id)
            )
        )
    if filters.exclude_lead_ids:
        conds.append(~Lead.id.in_(filters.exclude_lead_ids))

    cf = (filters.closing_funnel or "").strip().lower()
    if cf == "rdv_pose":
        conds.append(Lead.status.in_(legacy_raw_statuses_for_canonical("rdv")))
    elif cf == "rdv_termine":
        conds.append(
            exists(
                select(LeadAppointment.id).where(
                    LeadAppointment.lead_id == Lead.id,
                    LeadAppointment.status == "done",
                )
            )
        )
    elif cf == "assigne_closer":
        conds.append(
            exists(
                select(MemberLeadClassification.id).where(
                    MemberLeadClassification.source_lead_id == Lead.id,
                    MemberLeadClassification.deleted_at.is_(None),
                    MemberLeadClassification.filtre == "prometteur",
                    MemberLeadClassification.assigned_closer_id.isnot(None),
                )
            )
        )
    elif cf == "finalise_closer":
        conds.append(
            exists(
                select(LeadStatusEvent.id).where(
                    LeadStatusEvent.lead_id == Lead.id,
                    LeadStatusEvent.to_status == "rdv",
                    LeadStatusEvent.user_id.in_(select(User.id).where(User.role == "closer")),
                )
            )
        )
    return conds


# Sentinel partagé : importé par app/api/leads pour différencier "non fourni" de null
UNSET = object()


async def update_lead(db: AsyncSession, lead_id: int, data: LeadUpdate) -> Lead | None:
    lead = await get_lead(db, lead_id)
    if not lead:
        return None
    for field_name, value in data.__dict__.items():
        if value is UNSET:
            continue          # non fourni → ne pas toucher
        if value is not None:
            setattr(lead, field_name, value)
        elif field_name == "category_id":
            # Seul category_id peut être None explicite (déassignation)
            setattr(lead, field_name, None)
        # Tous les autres champs à None → ignorés (comportement original)
    lead.updated_at = utcnow()
    await db.flush()
    return lead


async def delete_lead(db: AsyncSession, lead_id: int) -> bool:
    lead = await db.get(Lead, lead_id)
    if not lead:
        return False
    await db.delete(lead)
    return True


async def add_tag_to_lead(db: AsyncSession, lead_id: int, tag_id: int) -> None:
    existing = await db.get(LeadTag, (lead_id, tag_id))
    if not existing:
        lt = LeadTag(lead_id=lead_id, tag_id=tag_id, created_at=utcnow())
        db.add(lt)
        await db.flush()


async def remove_tag_from_lead(db: AsyncSession, lead_id: int, tag_id: int) -> None:
    lt = await db.get(LeadTag, (lead_id, tag_id))
    if lt:
        await db.delete(lt)
        await db.flush()


async def log_lead_status_event(
    db: AsyncSession,
    lead_id: int,
    from_status: str | None,
    to_status: str,
    user_id: int | None,
    note: str | None = None,
) -> None:
    ev = LeadStatusEvent(
        lead_id=lead_id,
        from_status=from_status,
        to_status=to_status,
        user_id=user_id,
        note=note,
        created_at=utcnow(),
    )
    db.add(ev)
    await db.flush()


async def list_lead_status_events(db: AsyncSession, lead_id: int) -> list[LeadStatusEvent]:
    q = (
        select(LeadStatusEvent)
        .options(selectinload(LeadStatusEvent.user))
        .where(LeadStatusEvent.lead_id == lead_id)
        .order_by(LeadStatusEvent.created_at.desc())
    )
    r = await db.execute(q)
    return list(r.scalars().all())


async def list_lead_appointments(db: AsyncSession, lead_id: int) -> list[LeadAppointment]:
    q = (
        select(LeadAppointment)
        .options(selectinload(LeadAppointment.user))
        .where(LeadAppointment.lead_id == lead_id)
        .order_by(LeadAppointment.scheduled_at.desc())
    )
    r = await db.execute(q)
    return list(r.scalars().all())


async def list_user_appointments_in_range(
    db: AsyncSession,
    user_id: int,
    start: datetime,
    end: datetime,
) -> list[LeadAppointment]:
    q = (
        select(LeadAppointment)
        .options(selectinload(LeadAppointment.user), selectinload(LeadAppointment.lead))
        .where(
            LeadAppointment.user_id == user_id,
            LeadAppointment.scheduled_at >= start,
            LeadAppointment.scheduled_at < end,
        )
        .order_by(LeadAppointment.scheduled_at.asc())
    )
    r = await db.execute(q)
    return list(r.scalars().all())


async def create_lead_appointment(
    db: AsyncSession,
    *,
    lead_id: int,
    user_id: int | None,
    scheduled_at: datetime,
    duration_minutes: int,
    notes: str | None,
    meeting_link: str | None,
    status: str,
) -> LeadAppointment:
    ap = LeadAppointment(
        lead_id=lead_id,
        user_id=user_id,
        scheduled_at=scheduled_at,
        duration_minutes=duration_minutes,
        notes=notes,
        meeting_link=meeting_link,
        status=status,
    )
    db.add(ap)
    await db.flush()
    await db.refresh(ap)
    return ap


async def get_lead_appointment(db: AsyncSession, appointment_id: int) -> LeadAppointment | None:
    q = select(LeadAppointment).where(LeadAppointment.id == appointment_id)
    r = await db.execute(q)
    return r.scalar_one_or_none()


async def get_member_appointment_for_user(
    db: AsyncSession,
    *,
    appointment_id: int,
    user_id: int,
) -> LeadAppointment | None:
    """RDV appartenant à l’utilisateur, avec le lead chargé (pour le nom société)."""
    q = (
        select(LeadAppointment)
        .options(selectinload(LeadAppointment.lead))
        .where(
            LeadAppointment.id == appointment_id,
            LeadAppointment.user_id == user_id,
        )
    )
    r = await db.execute(q)
    return r.scalar_one_or_none()


async def update_lead_appointment(
    db: AsyncSession,
    appointment_id: int,
    *,
    scheduled_at: datetime | None = None,
    duration_minutes: int | None = None,
    notes: str | None = None,
    meeting_link: str | None = None,
    status: str | None = None,
) -> LeadAppointment | None:
    ap = await get_lead_appointment(db, appointment_id)
    if not ap:
        return None
    if scheduled_at is not None:
        ap.scheduled_at = scheduled_at
    if duration_minutes is not None:
        ap.duration_minutes = duration_minutes
    if notes is not None:
        ap.notes = notes
    if meeting_link is not None:
        ap.meeting_link = meeting_link
    if status is not None:
        ap.status = status
    ap.updated_at = utcnow()
    await db.flush()
    await db.refresh(ap)
    return ap


async def delete_lead_appointment(db: AsyncSession, appointment_id: int) -> bool:
    ap = await get_lead_appointment(db, appointment_id)
    if not ap:
        return False
    await db.delete(ap)
    await db.flush()
    return True


async def mark_lead_contacted(db: AsyncSession, lead_id: int) -> None:
    """Après envoi campagne : passage à « ct » si le lead était encore « nc » (sans dégrader pm/rdv/kol)."""
    lead = await db.get(Lead, lead_id)
    if not lead or lead.status != "nc":
        return
    old = lead.status
    lead.status = "ct"
    lead.updated_at = utcnow()
    await db.flush()
    await log_lead_status_event(db, lead_id, old, "ct", user_id=None)


async def get_lead_stats(db: AsyncSession) -> dict[str, object]:
    total = (await db.execute(select(func.count(Lead.id)))).scalar_one()
    avg_score = (await db.execute(select(func.avg(Lead.quality_score)))).scalar_one()
    with_email = (await db.execute(
        select(func.count(Lead.id)).where(Lead.primary_email.isnot(None))
    )).scalar_one()
    return {
        "total": total,
        "avg_score": round(float(avg_score or 0), 2),
        "with_email": with_email,
        "contact_rate": round(with_email / total * 100, 1) if total > 0 else 0.0,
    }

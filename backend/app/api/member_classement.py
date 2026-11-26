"""
Classement membre (colonnes perso : non contacté, À closer, À recontacter, leads perdu) — par utilisateur.
Setters : exclusivité sur les leads source ; closers : pool Prometteur + attribution.
"""
from __future__ import annotations

import math
from typing import Any, cast

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import case, distinct, func, or_, select, update

from app.auth_deps import (
    ROLE_MEMBER,
    get_current_user,
    is_closer_role,
    is_pure_closer_role,
    is_setter_closer_role,
    is_setter_role,
)
from app.dependencies import DBSession
from db.base import utcnow
from db.models.lead import Lead
from db.models.member_classement import MemberClassementActivityLog, MemberLeadClassification
from db.models.sales_script import SalesScript
from db.models.user import User
from db.repositories.lead_repo import (
    LeadFilters,
    count_base_leads_for_pipeline_status_excluding_classified,
    count_leads,
    log_lead_status_event,
)
from services.lead_pipeline import normalize_pipeline_status
from services.member_productivity_service import record_prometteur_mark_if_entered
from services.member_workspace_broadcast import broadcast_member_workspace

router = APIRouter(prefix="/member/classement", tags=["member-classement"])

VALID_FILTRES = frozenset(
    {"non_contacte", "prometteur", "recontacter", "leads_perdu", "attente_closing", "deal_crm_complete"}
)
# Fiches créables / déplaçables par le membre (hors admin — « deal complété » est posé à l’envoi CRM).
CREATABLE_FILTRES = frozenset(
    {"non_contacte", "prometteur", "recontacter", "leads_perdu", "attente_closing"}
)
# Fiches visibles par les closers (pool partagé + claim).
CLOSER_POOL_FILTRES = frozenset({"prometteur", "attente_closing"})
# Onglet closer / setter : fiches déjà transmises au CRM (suit `crm_export_status == sent`).
CLOSER_SETTER_CRM_COMPLETE_FILTRE = "deal_crm_complete"
CLOSING_URGENCE_VALUES = frozenset({"faible", "modere", "fort"})


def _maybe_auto_assign_setter_closer_for_owner_pool(
    row: MemberLeadClassification,
    *,
    user: User,
    role: str,
) -> None:
    """Propriétaire avec rôle setter+closer : si la fiche est en pool « À closer » sans attribution, auto-attribution.
    Sinon un autre closer peut claim la fiche entre-temps alors que le même collaborateur enchaîne setter puis closer."""
    if not is_setter_closer_role(role):
        return
    if row.user_id != user.id:
        return
    if row.filtre not in CLOSER_POOL_FILTRES:
        return
    if row.assigned_closer_id is not None:
        return
    row.assigned_closer_id = user.id


class ClientLegalPayload(BaseModel):
    """Données client pour devis, facture, contrat (saisie typiquement par le closer)."""

    siret: str = ""
    siren: str = ""
    vat_number: str = ""
    legal_form: str = ""
    company_legal_name: str = ""
    first_name: str = ""
    last_name: str = ""
    email: str = ""
    phone: str = ""
    address_line1: str = ""
    address_line2: str = ""
    postal_code: str = ""
    city: str = ""
    country: str = ""
    notes: str = ""


def _normalize_closing_urgence(raw: str) -> str:
    t = raw.strip().lower().replace("é", "e")
    return t


class ClassementCreate(BaseModel):
    filtre: str
    company_name: str = ""
    url: str = ""
    primary_phone: str = ""
    sector: str = ""
    notes: str = ""
    resume_premier_appel: str = ""
    info_second_appel: str = ""
    resume_complement: str = ""
    raison_perte: str = ""
    resume_deuxieme_appel: str = ""
    closing_probleme: str = ""
    closing_urgence: str = ""
    closing_timing_rappel: str = ""
    source_lead_id: int | None = None


class ClassementUpdate(BaseModel):
    filtre: str | None = None
    company_name: str | None = None
    url: str | None = None
    primary_phone: str | None = None
    sector: str | None = None
    notes: str | None = None
    resume_premier_appel: str | None = None
    info_second_appel: str | None = None
    resume_complement: str | None = None
    raison_perte: str | None = None
    resume_deuxieme_appel: str | None = None
    closing_probleme: str | None = None
    closing_urgence: str | None = None
    closing_timing_rappel: str | None = None
    client_legal: ClientLegalPayload | None = None
    script_used_id: int | None = None


class ClassementResponse(BaseModel):
    id: int
    source_lead_id: int | None
    filtre: str
    delegation_notes: str = ""
    company_name: str
    url: str
    primary_phone: str
    sector: str
    notes: str
    resume_premier_appel: str
    info_second_appel: str
    resume_complement: str
    raison_perte: str
    resume_deuxieme_appel: str
    closing_probleme: str
    closing_urgence: str
    closing_timing_rappel: str
    client_legal: dict[str, Any] = Field(default_factory=dict)
    assigned_closer_id: int | None = None
    assigned_closer_name: str | None = None
    # Workflow CrmNexus (voir docs/LEADNEXUS-CRM-INTEGRATION.md)
    crm_export_status: str = "none"
    crm_export_requested_at: str | None = None
    crm_export_sent_at: str | None = None
    crm_realignement_message: str | None = None
    crm_realignement_at: str | None = None
    created_at: str
    updated_at: str
    script_used_id: int | None = None
    script_used_label: str | None = None
    # Propriétaire de la fiche (setter) — préfixe email + rôle (jamais l’email complet).
    owner_email_prefix: str = ""
    owner_role: str = ""
    # Délégation vers « Attente closing » (qui a déclenché l’action).
    delegated_by_email_prefix: str | None = None
    delegated_by_role: str | None = None
    delegated_at: str | None = None

    model_config = {"from_attributes": False}


class ClassementPageResponse(BaseModel):
    items: list[ClassementResponse]
    total: int
    page: int
    pages: int


class ClassementCountsOut(BaseModel):
    """Comptes sidebar : filtres perso + rdv/kol = même règle que GET /leads avec exclude_in_my_classement."""

    non_contacte: int
    prometteur: int
    attente_closing: int
    recontacter: int
    leads_perdu: int
    """Fiches transmises au CRM (prise en charge côté CrmNexus) — closer et setter."""
    deal_crm_complete: int
    rdv: int
    kol: int


def _classification_display_key_expr():
    """Clé d’affichage : 1 ligne par lead source ; fiches sans source = 1 par id."""
    return case(
        (MemberLeadClassification.source_lead_id.isnot(None), MemberLeadClassification.source_lead_id),
        else_=-MemberLeadClassification.id,
    )


def _pick_canonical_classification(
    group: list[MemberLeadClassification],
    user: User,
    *,
    is_closer: bool,
) -> MemberLeadClassification:
    """En cas de doublons historiques sur le même source_lead_id, garde une fiche cohérente."""
    if len(group) == 1:
        return group[0]
    if is_closer:
        mine = [r for r in group if r.assigned_closer_id == user.id]
        if mine:
            return max(mine, key=lambda r: r.id)
        pool = [r for r in group if r.assigned_closer_id is None]
        if pool:
            return max(pool, key=lambda r: r.id)
    return max(group, key=lambda r: r.id)


def _dedupe_classifications_by_source(
    rows: list[MemberLeadClassification],
    user: User,
    *,
    is_closer: bool,
    oldest_first: bool = False,
) -> list[MemberLeadClassification]:
    by_source: dict[int | None, list[MemberLeadClassification]] = {}
    for r in rows:
        by_source.setdefault(r.source_lead_id, []).append(r)
    out: list[MemberLeadClassification] = []
    for sid, group in by_source.items():
        if sid is None:
            out.extend(group)
        else:
            out.append(_pick_canonical_classification(group, user, is_closer=is_closer))
    def _ts(r: MemberLeadClassification) -> float:
        if r.created_at is None:
            return 0.0
        return r.created_at.timestamp()

    out.sort(key=lambda r: (_ts(r), r.id), reverse=not oldest_first)
    return out


async def _load_user_names(db: DBSession, user_ids: set[int]) -> dict[int, str]:
    """Charge les noms d'utilisateurs par lot (évite N+1 en liste)."""
    if not user_ids:
        return {}
    result = await db.execute(select(User.id, User.name).where(User.id.in_(user_ids)))
    return {row.id: row.name for row in result.all()}


async def _load_users_by_ids(db: DBSession, user_ids: set[int]) -> dict[int, User]:
    """Charge les User par lot (email + rôle pour affichage préfixe)."""
    if not user_ids:
        return {}
    result = await db.execute(select(User).where(User.id.in_(user_ids)))
    return {u.id: u for u in result.scalars().all()}


async def _closer_name_for(db: DBSession, closer_id: int | None) -> str | None:
    """Résout le nom d'un closer depuis son id (pour les réponses unitaires)."""
    if closer_id is None:
        return None
    u = await db.get(User, closer_id)
    return u.name if u else None


def _client_legal_out(row: MemberLeadClassification) -> dict[str, Any]:
    raw = getattr(row, "client_legal_json", None)
    if not isinstance(raw, dict):
        raw = {}
    defaults = {k: "" for k in ClientLegalPayload.model_fields}
    merged: dict[str, Any] = {**defaults}
    for k in defaults:
        v = raw.get(k)
        merged[k] = v if isinstance(v, str) else (str(v) if v is not None else "")
    return cast(dict[str, Any], ClientLegalPayload.model_validate(merged).model_dump())


def _crm_export_status(row: MemberLeadClassification) -> str:
    s = getattr(row, "crm_export_status", None) or "none"
    return s if s in ("none", "pending", "sent", "realignement", "revoked") else "none"


def _email_local_part(email: str | None) -> str:
    """Identifiant affichable : partie avant @ (pas d’email complet)."""
    if not email or not isinstance(email, str):
        return ""
    e = email.strip()
    if "@" in e:
        return (e.split("@", 1)[0].strip() or "—")[:120]
    return e[:120] if e else ""


def _role_display_fr(role: str | None) -> str:
    r = (role or "member").strip().lower()
    return {
        "admin": "Admin",
        "member": "Membre",
        "setter": "Setter",
        "closer": "Closer",
        "setter_closer": "Setter & closer",
    }.get(r, role or "—")


def _script_label_from_script(s: SalesScript | None) -> str | None:
    if s is None:
        return None
    return f"{s.sector} · {s.variant_label or f'Hook {s.hook_index}'}"


async def _script_for_row(db: DBSession, row: MemberLeadClassification) -> SalesScript | None:
    sid = getattr(row, "script_used_id", None)
    if sid is None:
        return None
    return await db.get(SalesScript, sid)


async def _scripts_map_for_rows(db: DBSession, rows: list[MemberLeadClassification]) -> dict[int, SalesScript]:
    ids = {r.script_used_id for r in rows if getattr(r, "script_used_id", None)}
    if not ids:
        return {}
    result = await db.execute(select(SalesScript).where(SalesScript.id.in_(ids)))
    return {s.id: s for s in result.scalars().all()}


async def _apply_script_used_id(db: DBSession, row: MemberLeadClassification, body: ClassementUpdate) -> None:
    data = body.model_dump(exclude_unset=True)
    if "script_used_id" not in data:
        return
    v = data["script_used_id"]
    if v is None:
        row.script_used_id = None
        return
    s = await db.get(SalesScript, v)
    if not s or not s.is_active:
        raise HTTPException(status_code=400, detail="Script invalide ou inactif.")
    row.script_used_id = v


async def _maybe_log_script_change(
    db: DBSession,
    user_id: int,
    row: MemberLeadClassification,
    body: ClassementUpdate,
    prev_script_id: int | None,
) -> None:
    data = body.model_dump(exclude_unset=True)
    if "script_used_id" not in data:
        return
    new_id = getattr(row, "script_used_id", None)
    if new_id == prev_script_id:
        return
    new_script = await db.get(SalesScript, new_id) if new_id else None
    prev_script = await db.get(SalesScript, prev_script_id) if prev_script_id else None
    await _log_activity(
        db,
        user_id=user_id,
        classification_id=row.id,
        action="script_used",
        snapshot={
            "script_used_id": new_id,
            "script_used_label": _script_label_from_script(new_script),
            "previous_script_used_id": prev_script_id,
            "previous_script_used_label": _script_label_from_script(prev_script),
        },
    )


def _to_response(
    row: MemberLeadClassification,
    *,
    closer_name: str | None = None,
    script: SalesScript | None = None,
    owner_user: User | None = None,
    delegated_by_user: User | None = None,
) -> ClassementResponse:
    req_at = getattr(row, "crm_export_requested_at", None)
    sent_at = getattr(row, "crm_export_sent_at", None)
    real_at = getattr(row, "crm_realignement_at", None)
    sid = getattr(row, "script_used_id", None)
    script_label: str | None = None
    if script is not None:
        script_label = f"{script.sector} · {script.variant_label or f'Hook {script.hook_index}'}"
    owner_prefix = _email_local_part(owner_user.email) if owner_user else ""
    owner_role_str = _role_display_fr(owner_user.role) if owner_user else ""
    delegated_prefix: str | None = None
    delegated_role: str | None = None
    delegated_at_iso: str | None = None
    if delegated_by_user is not None:
        delegated_prefix = _email_local_part(delegated_by_user.email) or None
        delegated_role = _role_display_fr(delegated_by_user.role)
        da = getattr(row, "delegated_at", None)
        delegated_at_iso = da.isoformat() if da else None
    return ClassementResponse(
        id=row.id,
        source_lead_id=row.source_lead_id,
        filtre=row.filtre,
        company_name=row.company_name or "",
        url=row.url or "",
        primary_phone=row.primary_phone or "",
        sector=row.sector or "",
        notes=row.notes or "",
        resume_premier_appel=getattr(row, "resume_premier_appel", None) or "",
        info_second_appel=getattr(row, "info_second_appel", None) or "",
        resume_complement=getattr(row, "resume_complement", None) or "",
        raison_perte=getattr(row, "raison_perte", None) or "",
        resume_deuxieme_appel=getattr(row, "resume_deuxieme_appel", None) or "",
        closing_probleme=getattr(row, "closing_probleme", None) or "",
        closing_urgence=getattr(row, "closing_urgence", None) or "",
        closing_timing_rappel=getattr(row, "closing_timing_rappel", None) or "",
        client_legal=_client_legal_out(row),
        assigned_closer_id=getattr(row, "assigned_closer_id", None),
        assigned_closer_name=closer_name,
        crm_export_status=_crm_export_status(row),
        crm_export_requested_at=req_at.isoformat() if req_at else None,
        crm_export_sent_at=sent_at.isoformat() if sent_at else None,
        crm_realignement_message=(getattr(row, "crm_realignement_message", None) or None),
        crm_realignement_at=real_at.isoformat() if real_at else None,
        created_at=row.created_at.isoformat() if row.created_at else "",
        updated_at=row.updated_at.isoformat() if row.updated_at else "",
        delegation_notes=(getattr(row, "delegation_notes", None) or ""),
        script_used_id=sid,
        script_used_label=script_label,
        owner_email_prefix=owner_prefix,
        owner_role=owner_role_str,
        delegated_by_email_prefix=delegated_prefix,
        delegated_by_role=delegated_role,
        delegated_at=delegated_at_iso,
    )


async def _classement_response_row(db: DBSession, row: MemberLeadClassification) -> ClassementResponse:
    owner = await db.get(User, row.user_id)
    delegated = None
    did = getattr(row, "delegated_by_user_id", None)
    if did:
        delegated = await db.get(User, did)
    return _to_response(
        row,
        closer_name=await _closer_name_for(db, row.assigned_closer_id),
        script=await _script_for_row(db, row),
        owner_user=owner,
        delegated_by_user=delegated,
    )


def _validate_classification_row(row: MemberLeadClassification) -> None:
    """Champs obligatoires selon la catégorie (filtre)."""
    f = row.filtre
    if f == "deal_crm_complete":
        return
    if f == "recontacter":
        if not (row.resume_premier_appel or "").strip():
            raise HTTPException(
                status_code=400,
                detail="Le résumé du premier appel est obligatoire pour « À recontacter ».",
            )
        if not (row.info_second_appel or "").strip():
            raise HTTPException(
                status_code=400,
                detail="L'information pour le second appel est obligatoire pour « À recontacter ».",
            )
        return
    if f == "leads_perdu":
        if not (row.resume_premier_appel or "").strip():
            raise HTTPException(
                status_code=400,
                detail="Le résumé du premier appel est obligatoire pour « Leads perdu ».",
            )
        if not (row.raison_perte or "").strip():
            raise HTTPException(
                status_code=400,
                detail="La raison de la perte est obligatoire pour « Leads perdu ».",
            )
        return
    if f in ("prometteur", "attente_closing"):
        if not (row.resume_premier_appel or "").strip():
            raise HTTPException(
                status_code=400,
                detail="Le résumé du premier appel est obligatoire pour « À closer ».",
            )
        if not (row.closing_probleme or "").strip():
            raise HTTPException(
                status_code=400,
                detail="Le problème évoqué (fiche de closing) est obligatoire pour « À closer ».",
            )
        u = _normalize_closing_urgence(row.closing_urgence or "")
        if u not in CLOSING_URGENCE_VALUES:
            raise HTTPException(
                status_code=400,
                detail="Niveau d'urgence invalide (faible, modéré ou fort).",
            )
        if not (row.closing_timing_rappel or "").strip():
            raise HTTPException(
                status_code=400,
                detail="Le bon timing du rappel est obligatoire pour « À closer ».",
            )
        return
    if f == "non_contacte":
        if not (row.notes or "").strip():
            raise HTTPException(status_code=400, detail="Les infos complémentaires sont obligatoires.")


async def _log_activity(
    db: DBSession,
    *,
    user_id: int,
    classification_id: int | None,
    action: str,
    snapshot: dict[str, Any],
) -> None:
    log = MemberClassementActivityLog(
        user_id=user_id,
        classification_id=classification_id,
        action=action,
        snapshot_json=MemberClassementActivityLog.snapshot_dumps(snapshot),
    )
    db.add(log)


async def _maybe_advance_base_status_to_pm(
    db: DBSession,
    source_lead_id: int,
    user_id: int,
) -> None:
    """Avance le statut base du lead à 'pm' si actuellement 'nc' ou 'ct'.
    Appelé quand un setter classe un lead en « À closer » (filtre prometteur), afin que le closer
    puisse ensuite le passer en 'rdv' (transition pm→rdv valide)."""
    lead = await db.get(Lead, source_lead_id)
    if not lead:
        return
    current = normalize_pipeline_status(getattr(lead, "status", None))
    if current not in ("nc", "ct"):
        return
    lead.status = "pm"
    await db.flush()
    await log_lead_status_event(db, source_lead_id, current, "pm", user_id, note="Classé À closer")


async def _count_user_filtre(db: DBSession, user_id: int, filtre: str) -> int:
    key = _classification_display_key_expr()
    conds = [
        MemberLeadClassification.user_id == user_id,
        MemberLeadClassification.filtre == filtre,
        MemberLeadClassification.deleted_at.is_(None),
    ]
    # Anciennes lignes « envoyées CRM » encore en colonne pool : ne pas les compter dans le pool.
    if filtre in ("prometteur", "attente_closing"):
        conds.append(MemberLeadClassification.crm_export_status != "sent")
    q = select(func.count(distinct(key))).where(*conds)
    r = await db.execute(q)
    return int(r.scalar_one() or 0)


async def _count_user_crm_complete(db: DBSession, user_id: int) -> int:
    """Setter : fiches dont il est propriétaire et déjà transmises au CRM."""
    key = _classification_display_key_expr()
    q = select(func.count(distinct(key))).where(
        MemberLeadClassification.user_id == user_id,
        MemberLeadClassification.crm_export_status == "sent",
        MemberLeadClassification.deleted_at.is_(None),
    )
    r = await db.execute(q)
    return int(r.scalar_one() or 0)


async def _count_closer_crm_complete(db: DBSession, closer_user_id: int) -> int:
    """Closer : fiches qui lui sont attribuées et déjà transmises au CRM."""
    key = _classification_display_key_expr()
    q = select(func.count(distinct(key))).where(
        MemberLeadClassification.assigned_closer_id == closer_user_id,
        MemberLeadClassification.crm_export_status == "sent",
        MemberLeadClassification.deleted_at.is_(None),
    )
    r = await db.execute(q)
    return int(r.scalar_one() or 0)


async def _count_base_pipeline_status(db: DBSession, status: str) -> int:
    """Nombre de leads base avec ce statut pipeline, hors leads déjà dans un classement actif."""
    return await count_base_leads_for_pipeline_status_excluding_classified(db, status)


async def _count_closer_prom_pool(db: DBSession, closer_user_id: int) -> int:
    """Effectif affichable : une entrée par lead source (doublons historiques exclus)."""
    key = _classification_display_key_expr()
    q = select(func.count(distinct(key))).where(
        MemberLeadClassification.filtre == "prometteur",
        MemberLeadClassification.crm_export_status != "sent",
        MemberLeadClassification.deleted_at.is_(None),
        or_(
            MemberLeadClassification.assigned_closer_id.is_(None),
            MemberLeadClassification.assigned_closer_id == closer_user_id,
        ),
    )
    r = await db.execute(q)
    return int(r.scalar_one() or 0)


async def _count_closer_attente_pool(db: DBSession, closer_user_id: int) -> int:
    """Pool « attente de closing » — même logique que prometteur (distinct source)."""
    key = _classification_display_key_expr()
    q = select(func.count(distinct(key))).where(
        MemberLeadClassification.filtre == "attente_closing",
        MemberLeadClassification.crm_export_status != "sent",
        MemberLeadClassification.deleted_at.is_(None),
        or_(
            MemberLeadClassification.assigned_closer_id.is_(None),
            MemberLeadClassification.assigned_closer_id == closer_user_id,
        ),
    )
    r = await db.execute(q)
    return int(r.scalar_one() or 0)


async def _count_setter_closer_crm_complete(db: DBSession, user_id: int) -> int:
    """setter_closer : fiches CRM envoyées dont il est propriétaire setter ou closer attribué."""
    key = _classification_display_key_expr()
    q = select(func.count(distinct(key))).where(
        MemberLeadClassification.crm_export_status == "sent",
        MemberLeadClassification.deleted_at.is_(None),
        or_(
            MemberLeadClassification.user_id == user_id,
            MemberLeadClassification.assigned_closer_id == user_id,
        ),
    )
    r = await db.execute(q)
    return int(r.scalar_one() or 0)


@router.get("/counts", response_model=ClassementCountsOut)
async def classement_counts(
    db: DBSession,
    user: User = Depends(get_current_user),
):
    rdv = await _count_base_pipeline_status(db, "rdv")
    kol = await _count_base_pipeline_status(db, "kol")
    role = getattr(user, "role", None) or ROLE_MEMBER
    if is_pure_closer_role(role):
        n = await _count_closer_prom_pool(db, user.id)
        ac = await _count_closer_attente_pool(db, user.id)
        dcc = await _count_closer_crm_complete(db, user.id)
        return ClassementCountsOut(
            non_contacte=0,
            prometteur=n,
            attente_closing=ac,
            recontacter=0,
            leads_perdu=0,
            deal_crm_complete=dcc,
            rdv=rdv,
            kol=kol,
        )
    if is_setter_closer_role(role):
        nc = await _count_user_filtre(db, user.id, "non_contacte")
        pm = await _count_closer_prom_pool(db, user.id)
        ac = await _count_closer_attente_pool(db, user.id)
        rc = await _count_user_filtre(db, user.id, "recontacter")
        lp = await _count_user_filtre(db, user.id, "leads_perdu")
        dcc = await _count_setter_closer_crm_complete(db, user.id)
        return ClassementCountsOut(
            non_contacte=nc,
            prometteur=pm,
            attente_closing=ac,
            recontacter=rc,
            leads_perdu=lp,
            deal_crm_complete=dcc,
            rdv=rdv,
            kol=kol,
        )
    nc = await _count_user_filtre(db, user.id, "non_contacte")
    pm = await _count_user_filtre(db, user.id, "prometteur")
    ac = await _count_user_filtre(db, user.id, "attente_closing")
    rc = await _count_user_filtre(db, user.id, "recontacter")
    lp = await _count_user_filtre(db, user.id, "leads_perdu")
    dcc = await _count_user_crm_complete(db, user.id)
    return ClassementCountsOut(
        non_contacte=nc,
        prometteur=pm,
        attente_closing=ac,
        recontacter=rc,
        leads_perdu=lp,
        deal_crm_complete=dcc,
        rdv=rdv,
        kol=kol,
    )


@router.get("", response_model=ClassementPageResponse)
async def list_my_classement(
    db: DBSession,
    user: User = Depends(get_current_user),
    filtre: str | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(50, ge=1, le=200),
):
    role = getattr(user, "role", None) or ROLE_MEMBER
    closer_crm_tabs = CLOSER_POOL_FILTRES | {CLOSER_SETTER_CRM_COMPLETE_FILTRE}
    if is_pure_closer_role(role):
        if filtre is not None and filtre not in closer_crm_tabs:
            raise HTTPException(
                status_code=403,
                detail="Les closers n’accèdent qu’aux filtres « À closer », « Attente closing » et « Deal complété (CRM) ».",
            )
        ef = filtre or "prometteur"
        if ef == CLOSER_SETTER_CRM_COMPLETE_FILTRE:
            q = select(MemberLeadClassification).where(
                MemberLeadClassification.crm_export_status == "sent",
                MemberLeadClassification.deleted_at.is_(None),
                MemberLeadClassification.assigned_closer_id == user.id,
            )
        else:
            q = select(MemberLeadClassification).where(
                MemberLeadClassification.filtre == ef,
                MemberLeadClassification.crm_export_status != "sent",
                MemberLeadClassification.deleted_at.is_(None),
                or_(
                    MemberLeadClassification.assigned_closer_id.is_(None),
                    MemberLeadClassification.assigned_closer_id == user.id,
                ),
            )
    elif is_setter_closer_role(role):
        if filtre is not None and filtre not in VALID_FILTRES:
            raise HTTPException(status_code=400, detail="Filtre invalide.")
        ef = filtre or "non_contacte"
        if ef in closer_crm_tabs:
            if ef == CLOSER_SETTER_CRM_COMPLETE_FILTRE:
                q = select(MemberLeadClassification).where(
                    MemberLeadClassification.crm_export_status == "sent",
                    MemberLeadClassification.deleted_at.is_(None),
                    or_(
                        MemberLeadClassification.user_id == user.id,
                        MemberLeadClassification.assigned_closer_id == user.id,
                    ),
                )
            else:
                q = select(MemberLeadClassification).where(
                    MemberLeadClassification.filtre == ef,
                    MemberLeadClassification.crm_export_status != "sent",
                    MemberLeadClassification.deleted_at.is_(None),
                    or_(
                        MemberLeadClassification.assigned_closer_id.is_(None),
                        MemberLeadClassification.assigned_closer_id == user.id,
                    ),
                )
        else:
            q = select(MemberLeadClassification).where(
                MemberLeadClassification.user_id == user.id,
                MemberLeadClassification.deleted_at.is_(None),
            )
            fc = filtre or "non_contacte"
            if fc not in VALID_FILTRES:
                raise HTTPException(status_code=400, detail="Filtre invalide.")
            if fc == CLOSER_SETTER_CRM_COMPLETE_FILTRE:
                q = q.where(MemberLeadClassification.crm_export_status == "sent")
            else:
                q = q.where(MemberLeadClassification.filtre == fc)
                if fc in ("prometteur", "attente_closing"):
                    q = q.where(MemberLeadClassification.crm_export_status != "sent")
    else:
        if not is_setter_role(role):
            raise HTTPException(status_code=403, detail="Accès refusé.")
        q = select(MemberLeadClassification).where(
            MemberLeadClassification.user_id == user.id,
            MemberLeadClassification.deleted_at.is_(None),
        )
        if filtre:
            if filtre not in VALID_FILTRES:
                raise HTTPException(status_code=400, detail="Filtre invalide.")
            if filtre == CLOSER_SETTER_CRM_COMPLETE_FILTRE:
                q = q.where(MemberLeadClassification.crm_export_status == "sent")
            else:
                q = q.where(MemberLeadClassification.filtre == filtre)
                if filtre in ("prometteur", "attente_closing"):
                    q = q.where(MemberLeadClassification.crm_export_status != "sent")
    # Colonne « À closer » / attente closing : les plus anciennes en premier (setter + closer) pour limiter l’attente.
    if is_pure_closer_role(role):
        if (filtre or "prometteur") == CLOSER_SETTER_CRM_COMPLETE_FILTRE:
            q = q.order_by(MemberLeadClassification.crm_export_sent_at.desc().nulls_last(), MemberLeadClassification.id.desc())
        else:
            q = q.order_by(MemberLeadClassification.created_at.asc())
    elif is_setter_closer_role(role):
        ef_ord = filtre or "non_contacte"
        if ef_ord in closer_crm_tabs:
            if ef_ord == CLOSER_SETTER_CRM_COMPLETE_FILTRE:
                q = q.order_by(MemberLeadClassification.crm_export_sent_at.desc().nulls_last(), MemberLeadClassification.id.desc())
            else:
                q = q.order_by(MemberLeadClassification.created_at.asc())
        else:
            q = q.order_by(MemberLeadClassification.created_at.desc())
    elif filtre in ("prometteur", "attente_closing"):
        q = q.order_by(MemberLeadClassification.created_at.asc())
    elif filtre == CLOSER_SETTER_CRM_COMPLETE_FILTRE:
        q = q.order_by(MemberLeadClassification.crm_export_sent_at.desc().nulls_last(), MemberLeadClassification.id.desc())
    else:
        q = q.order_by(MemberLeadClassification.created_at.desc())
    result = await db.execute(q)
    rows = result.scalars().all()
    ef_dedupe = filtre or ("prometteur" if is_pure_closer_role(role) else "non_contacte")
    pool_list_view = is_pure_closer_role(role) or (
        is_setter_closer_role(role) and ef_dedupe in closer_crm_tabs
    )
    rows = _dedupe_classifications_by_source(
        rows,
        user,
        is_closer=pool_list_view,
        oldest_first=pool_list_view or filtre in ("prometteur", "attente_closing"),
    )
    total = len(rows)
    pages = max(1, math.ceil(total / size)) if total > 0 else 1
    start = (page - 1) * size
    rows_page = rows[start : start + size]
    closer_ids = {r.assigned_closer_id for r in rows_page if r.assigned_closer_id is not None}
    closer_names = await _load_user_names(db, closer_ids)
    scripts_map = await _scripts_map_for_rows(db, rows_page)
    owner_and_delegated: set[int] = {r.user_id for r in rows_page}
    for r in rows_page:
        dbid = getattr(r, "delegated_by_user_id", None)
        if dbid:
            owner_and_delegated.add(dbid)
    users_map = await _load_users_by_ids(db, owner_and_delegated)
    items = [
        _to_response(
            r,
            closer_name=closer_names.get(r.assigned_closer_id) if r.assigned_closer_id else None,
            script=scripts_map.get(r.script_used_id) if r.script_used_id else None,
            owner_user=users_map.get(r.user_id),
            delegated_by_user=users_map.get(r.delegated_by_user_id) if getattr(r, "delegated_by_user_id", None) else None,
        )
        for r in rows_page
    ]
    return ClassementPageResponse(items=items, total=total, page=page, pages=pages)


@router.post("", response_model=ClassementResponse)
async def create_classement(
    db: DBSession,
    body: ClassementCreate,
    user: User = Depends(get_current_user),
):
    role = getattr(user, "role", None) or ROLE_MEMBER
    if is_pure_closer_role(role):
        raise HTTPException(
            status_code=403,
            detail="Les closers ne créent pas de fiches depuis la base. Utilisez le filtre « À closer » pour vous attribuer une fiche.",
        )
    if not is_setter_role(role):
        raise HTTPException(status_code=403, detail="Accès refusé.")

    if body.filtre not in CREATABLE_FILTRES:
        raise HTTPException(status_code=400, detail="Catégorie (filtre) invalide.")
    if body.filtre == "attente_closing":
        raise HTTPException(
            status_code=400,
            detail="Le filtre « Attente closing » est réservé au pool closer (délégation depuis « À closer »).",
        )
    notes = body.notes.strip()
    resume_premier_appel = body.resume_premier_appel.strip()
    info_second_appel = body.info_second_appel.strip()
    resume_complement = body.resume_complement.strip()
    raison_perte = body.raison_perte.strip()
    resume_deuxieme_appel = body.resume_deuxieme_appel.strip()
    closing_probleme = body.closing_probleme.strip()
    closing_urgence = _normalize_closing_urgence(body.closing_urgence)
    closing_timing_rappel = body.closing_timing_rappel.strip()

    source_lead: Lead | None = None
    if body.source_lead_id is not None:
        source_lead = await db.get(Lead, body.source_lead_id)
        if not source_lead:
            raise HTTPException(status_code=404, detail="Lead source introuvable.")
        existing_global = await db.execute(
            select(MemberLeadClassification).where(
                MemberLeadClassification.source_lead_id == body.source_lead_id,
                MemberLeadClassification.deleted_at.is_(None),
            )
        )
        row_global = existing_global.scalar_one_or_none()
        if row_global is not None:
            if row_global.user_id != user.id:
                raise HTTPException(
                    status_code=409,
                    detail="Ce lead est déjà pris en charge par un autre collaborateur.",
                )
            prev_filtre = row_global.filtre
            row_global.filtre = body.filtre
            row_global.company_name = body.company_name.strip() or row_global.company_name
            row_global.url = body.url.strip() if body.url is not None else row_global.url
            row_global.primary_phone = body.primary_phone.strip() if body.primary_phone is not None else row_global.primary_phone
            row_global.sector = body.sector.strip() if body.sector is not None else row_global.sector
            row_global.notes = notes
            row_global.resume_premier_appel = resume_premier_appel
            row_global.info_second_appel = info_second_appel
            row_global.resume_complement = resume_complement
            row_global.raison_perte = raison_perte
            row_global.resume_deuxieme_appel = resume_deuxieme_appel
            row_global.closing_probleme = closing_probleme
            row_global.closing_urgence = closing_urgence
            row_global.closing_timing_rappel = closing_timing_rappel
            if prev_filtre == "prometteur" and row_global.filtre != "prometteur":
                row_global.assigned_closer_id = None
            row_global.updated_at = utcnow()
            _maybe_auto_assign_setter_closer_for_owner_pool(row_global, user=user, role=role)
            _validate_classification_row(row_global)
            await db.flush()
            if row_global.filtre == "prometteur" and row_global.source_lead_id:
                await _maybe_advance_base_status_to_pm(db, row_global.source_lead_id, user.id)
            await record_prometteur_mark_if_entered(
                db,
                user_id=user.id,
                classification_id=row_global.id,
                prev_filtre=prev_filtre,
                new_filtre=row_global.filtre,
            )
            await _log_activity(
                db,
                user_id=user.id,
                classification_id=row_global.id,
                action="update",
                snapshot={"id": row_global.id, "filtre": row_global.filtre, "source_lead_id": row_global.source_lead_id, "company_name": row_global.company_name},
            )
            await db.refresh(row_global)
            await broadcast_member_workspace("classement")
            return await _classement_response_row(db, row_global)

    company_name = _resolve_company_name(body, source_lead)
    if not company_name:
        raise HTTPException(status_code=400, detail="Le nom de l’entreprise est obligatoire (saisie manuelle).")

    url = (body.url or "").strip()
    phone = (body.primary_phone or "").strip()
    sector = (body.sector or "").strip()
    if source_lead is not None:
        if not url:
            url = source_lead.url or ""
        if not phone:
            p = (source_lead.primary_phone or "").strip()
            if not p and source_lead.phones:
                p = next((x.strip() for x in source_lead.phones if x and str(x).strip()), "")
            phone = p
        if not sector:
            sector = (source_lead.sector or "").strip()

    row = MemberLeadClassification(
        user_id=user.id,
        source_lead_id=body.source_lead_id,
        filtre=body.filtre,
        company_name=company_name,
        url=url,
        primary_phone=phone,
        sector=sector,
        notes=notes,
        resume_premier_appel=resume_premier_appel,
        info_second_appel=info_second_appel,
        resume_complement=resume_complement,
        raison_perte=raison_perte,
        resume_deuxieme_appel=resume_deuxieme_appel,
        closing_probleme=closing_probleme,
        closing_urgence=closing_urgence,
        closing_timing_rappel=closing_timing_rappel,
    )
    _maybe_auto_assign_setter_closer_for_owner_pool(row, user=user, role=role)
    _validate_classification_row(row)
    db.add(row)
    await db.flush()
    if row.filtre == "prometteur" and row.source_lead_id:
        await _maybe_advance_base_status_to_pm(db, row.source_lead_id, user.id)
    await record_prometteur_mark_if_entered(
        db,
        user_id=user.id,
        classification_id=row.id,
        prev_filtre="",
        new_filtre=row.filtre,
    )
    await _log_activity(
        db,
        user_id=user.id,
        classification_id=row.id,
        action="create",
        snapshot={
            "id": row.id,
            "filtre": row.filtre,
            "source_lead_id": row.source_lead_id,
            "company_name": row.company_name,
        },
    )
    await db.refresh(row)
    await broadcast_member_workspace("classement")
    return await _classement_response_row(db, row)


def _resolve_company_name(body: ClassementCreate, source_lead: Lead | None) -> str:
    c = body.company_name.strip()
    if c:
        return c
    if source_lead is not None:
        return (
            (source_lead.company_name or "").strip()
            or (source_lead.url or "").strip()
            or f"Lead #{source_lead.id}"
        )
    return ""


@router.patch("/{classification_id}", response_model=ClassementResponse)
async def update_classement(
    db: DBSession,
    classification_id: int,
    body: ClassementUpdate,
    user: User = Depends(get_current_user),
):
    row = await db.get(MemberLeadClassification, classification_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Fiche introuvable.")

    role = getattr(user, "role", None) or ROLE_MEMBER

    # Closer sur fiche pool (setter propriétaire) : soit fiche réservée à lui, soit pool libre — dans ce dernier cas
    # seul script_used_id est autorisé (sinon 403 : prendre la fiche avant d’éditer le reste).
    closer_on_pool = (
        is_closer_role(role)
        and row.filtre in CLOSER_POOL_FILTRES
        and row.user_id != user.id
        and (
            row.assigned_closer_id == user.id
            or row.assigned_closer_id is None
        )
    )
    if closer_on_pool:
        data = body.model_dump(exclude_unset=True)
        if row.assigned_closer_id is None:
            forbidden = set(data.keys()) - {"script_used_id"}
            if forbidden:
                raise HTTPException(
                    status_code=403,
                    detail="Prenez la fiche en charge avant de modifier ces informations.",
                )
        if body.filtre is not None:
            if row.assigned_closer_id != user.id:
                raise HTTPException(
                    status_code=403,
                    detail="Seul le setter peut déplacer la fiche entre colonnes.",
                )
            # Closer assigné — déplacement autorisé
            if body.filtre not in CREATABLE_FILTRES:
                raise HTTPException(status_code=400, detail="Catégorie invalide.")
            if body.filtre == "attente_closing":
                raise HTTPException(
                    status_code=400,
                    detail="Utilisez l'action « Déléguer vers attente closing » pour ce filtre.",
                )
            prev_closer_filtre = row.filtre
            if prev_closer_filtre == "attente_closing":
                row.delegated_by_user_id = None
                row.delegated_at = None
            if prev_closer_filtre == "prometteur" and body.filtre != "prometteur":
                row.assigned_closer_id = None
            row.filtre = body.filtre
        if body.company_name is not None:
            row.company_name = body.company_name.strip()
        if body.url is not None:
            row.url = body.url.strip()
        if body.primary_phone is not None:
            row.primary_phone = body.primary_phone.strip()
        if body.sector is not None:
            row.sector = body.sector.strip()
        if body.notes is not None:
            row.notes = body.notes.strip()
        if body.resume_premier_appel is not None:
            row.resume_premier_appel = body.resume_premier_appel.strip()
        if body.resume_deuxieme_appel is not None:
            row.resume_deuxieme_appel = body.resume_deuxieme_appel.strip()
        if body.closing_probleme is not None:
            row.closing_probleme = body.closing_probleme.strip()
        if body.closing_urgence is not None:
            row.closing_urgence = _normalize_closing_urgence(body.closing_urgence)
        if body.closing_timing_rappel is not None:
            row.closing_timing_rappel = body.closing_timing_rappel.strip()
        if body.client_legal is not None:
            row.client_legal_json = body.client_legal.model_dump()
        prev_script_id = row.script_used_id
        await _apply_script_used_id(db, row, body)
        row.updated_at = utcnow()
        _validate_classification_row(row)
        await db.flush()
        await _maybe_log_script_change(db, user.id, row, body, prev_script_id)
        await _log_activity(
            db,
            user_id=user.id,
            classification_id=row.id,
            action="update",
            snapshot={"id": row.id, "filtre": row.filtre, "company_name": row.company_name, "as": "closer"},
        )
        await db.refresh(row)
        await broadcast_member_workspace("classement")
        return await _classement_response_row(db, row)

    if not is_setter_role(role) or row.user_id != user.id:
        raise HTTPException(status_code=404, detail="Fiche introuvable.")

    prev_filtre = row.filtre
    if body.filtre is not None:
        if body.filtre not in CREATABLE_FILTRES:
            raise HTTPException(status_code=400, detail="Catégorie invalide.")
        if body.filtre != row.filtre and _crm_export_status(row) == "sent":
            raise HTTPException(
                status_code=400,
                detail="Fiche déjà transmise au CRM — changement de catégorie réservé à l’admin (révocation).",
            )
        if body.filtre == "attente_closing":
            raise HTTPException(
                status_code=400,
                detail="Utilisez l’action « Déléguer vers attente closing » pour ce filtre.",
            )
        if prev_filtre == "attente_closing" and body.filtre != "attente_closing":
            row.delegated_by_user_id = None
            row.delegated_at = None
        if prev_filtre == "prometteur" and body.filtre != "prometteur":
            row.assigned_closer_id = None
        row.filtre = body.filtre
    if body.company_name is not None:
        row.company_name = body.company_name.strip()
    if body.url is not None:
        row.url = body.url.strip()
    if body.primary_phone is not None:
        row.primary_phone = body.primary_phone.strip()
    if body.sector is not None:
        row.sector = body.sector.strip()
    if body.notes is not None:
        n = body.notes.strip()
        if row.filtre == "non_contacte" and not n:
            raise HTTPException(status_code=400, detail="Les infos complémentaires ne peuvent pas être vides.")
        row.notes = n
    if body.resume_premier_appel is not None:
        row.resume_premier_appel = body.resume_premier_appel.strip()
    if body.resume_deuxieme_appel is not None:
        row.resume_deuxieme_appel = body.resume_deuxieme_appel.strip()
    if body.closing_probleme is not None:
        row.closing_probleme = body.closing_probleme.strip()
    if body.closing_urgence is not None:
        row.closing_urgence = _normalize_closing_urgence(body.closing_urgence)
    if body.closing_timing_rappel is not None:
        row.closing_timing_rappel = body.closing_timing_rappel.strip()
    if body.info_second_appel is not None:
        row.info_second_appel = body.info_second_appel.strip()
    if body.resume_complement is not None:
        row.resume_complement = body.resume_complement.strip()
    if body.raison_perte is not None:
        row.raison_perte = body.raison_perte.strip()
    if body.client_legal is not None:
        row.client_legal_json = body.client_legal.model_dump()
    prev_script_id = row.script_used_id
    await _apply_script_used_id(db, row, body)

    _maybe_auto_assign_setter_closer_for_owner_pool(row, user=user, role=role)

    row.updated_at = utcnow()
    _validate_classification_row(row)
    await db.flush()
    await _maybe_log_script_change(db, user.id, row, body, prev_script_id)
    if row.filtre == "prometteur" and row.source_lead_id:
        await _maybe_advance_base_status_to_pm(db, row.source_lead_id, user.id)
    await record_prometteur_mark_if_entered(
        db,
        user_id=user.id,
        classification_id=row.id,
        prev_filtre=prev_filtre,
        new_filtre=row.filtre,
    )
    await _log_activity(
        db,
        user_id=user.id,
        classification_id=row.id,
        action="update",
        snapshot={"id": row.id, "filtre": row.filtre, "company_name": row.company_name},
    )
    await db.refresh(row)
    await broadcast_member_workspace("classement")
    return await _classement_response_row(db, row)


class DelegateToClosingPoolBody(BaseModel):
    delegation_notes: str = Field(..., min_length=1, description="Contexte pour le closer suivant (produit, échanges…)")


@router.post("/{classification_id}/delegate-to-closing-pool", response_model=ClassementResponse)
async def delegate_to_closing_pool(
    db: DBSession,
    classification_id: int,
    body: DelegateToClosingPoolBody,
    user: User = Depends(get_current_user),
):
    """Déplace une fiche « À closer » vers le pool partagé « Attente closing » (closers uniquement ensuite)."""
    row = await db.get(MemberLeadClassification, classification_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Fiche introuvable.")
    role = getattr(user, "role", None) or ROLE_MEMBER
    if row.filtre != "prometteur":
        raise HTTPException(
            status_code=400,
            detail="Seules les fiches « À closer » peuvent être déléguées vers l’attente closing.",
        )
    can_owner = is_setter_role(role) and row.user_id == user.id
    can_assigned_closer = is_closer_role(role) and row.assigned_closer_id == user.id
    if not can_owner and not can_assigned_closer:
        raise HTTPException(status_code=403, detail="Action non autorisée sur cette fiche.")
    notes = body.delegation_notes.strip()
    if not notes:
        raise HTTPException(status_code=400, detail="Le contexte de délégation est obligatoire.")
    row.filtre = "attente_closing"
    row.assigned_closer_id = None
    row.delegation_notes = notes
    row.delegated_by_user_id = user.id
    row.delegated_at = utcnow()
    row.updated_at = utcnow()
    _validate_classification_row(row)
    await db.flush()
    await _log_activity(
        db,
        user_id=user.id,
        classification_id=row.id,
        action="delegate_to_closing_pool",
        snapshot={"id": row.id, "company_name": row.company_name},
    )
    await db.refresh(row)
    await broadcast_member_workspace("classement")
    return await _classement_response_row(db, row)


@router.post("/{classification_id}/claim-closer", response_model=ClassementResponse)
async def claim_closer(
    db: DBSession,
    classification_id: int,
    user: User = Depends(get_current_user),
):
    role = getattr(user, "role", None) or ROLE_MEMBER
    if not is_closer_role(role):
        raise HTTPException(status_code=403, detail="Réservé aux closers.")
    now = utcnow()
    # Mise à jour atomique : évite qu’un 2e closer « gagne » en course si deux clics simultanés.
    res = await db.execute(
        update(MemberLeadClassification)
        .where(
            MemberLeadClassification.id == classification_id,
            MemberLeadClassification.deleted_at.is_(None),
            MemberLeadClassification.filtre.in_(tuple(CLOSER_POOL_FILTRES)),
            or_(
                MemberLeadClassification.assigned_closer_id.is_(None),
                MemberLeadClassification.assigned_closer_id == user.id,
            ),
        )
        .values(assigned_closer_id=user.id, updated_at=now),
    )
    await db.flush()
    if res.rowcount == 0:
        row = await db.get(MemberLeadClassification, classification_id)
        if not row or row.deleted_at is not None:
            raise HTTPException(status_code=404, detail="Fiche introuvable.")
        if row.filtre not in CLOSER_POOL_FILTRES:
            raise HTTPException(status_code=400, detail="Seules les fiches « À closer » ou « Attente closing » peuvent être attribuées.")
        if row.assigned_closer_id is not None and row.assigned_closer_id != user.id:
            raise HTTPException(status_code=409, detail="Cette fiche est déjà attribuée à un autre closer.")
        raise HTTPException(status_code=404, detail="Fiche introuvable.")
    row = await db.get(MemberLeadClassification, classification_id)
    assert row is not None
    await _log_activity(
        db,
        user_id=user.id,
        classification_id=row.id,
        action="claim_closer",
        snapshot={"id": row.id, "assigned_closer_id": user.id},
    )
    await db.refresh(row)
    await broadcast_member_workspace("classement")
    return await _classement_response_row(db, row)


@router.post("/{classification_id}/release-closer", response_model=ClassementResponse)
async def release_closer(
    db: DBSession,
    classification_id: int,
    user: User = Depends(get_current_user),
):
    role = getattr(user, "role", None) or ROLE_MEMBER
    if not is_closer_role(role):
        raise HTTPException(status_code=403, detail="Réservé aux closers.")
    now = utcnow()
    res = await db.execute(
        update(MemberLeadClassification)
        .where(
            MemberLeadClassification.id == classification_id,
            MemberLeadClassification.deleted_at.is_(None),
            MemberLeadClassification.filtre.in_(tuple(CLOSER_POOL_FILTRES)),
            MemberLeadClassification.assigned_closer_id == user.id,
        )
        .values(assigned_closer_id=None, updated_at=now),
    )
    await db.flush()
    if res.rowcount == 0:
        row = await db.get(MemberLeadClassification, classification_id)
        if not row or row.deleted_at is not None:
            raise HTTPException(status_code=404, detail="Fiche introuvable.")
        if row.assigned_closer_id != user.id:
            raise HTTPException(status_code=403, detail="Vous n’êtes pas attribué à cette fiche.")
        raise HTTPException(status_code=404, detail="Fiche introuvable.")
    row = await db.get(MemberLeadClassification, classification_id)
    assert row is not None
    await _log_activity(
        db,
        user_id=user.id,
        classification_id=row.id,
        action="release_closer",
        snapshot={"id": row.id},
    )
    await db.refresh(row)
    await broadcast_member_workspace("classement")
    return await _classement_response_row(db, row)


@router.post("/{classification_id}/crm-export-request", response_model=ClassementResponse)
async def request_crm_export_to_crm(
    db: DBSession,
    classification_id: int,
    user: User = Depends(get_current_user),
):
    """Closer : demande l’envoi de la fiche vers CrmNexus (file d’attente admin)."""
    role = getattr(user, "role", None) or ROLE_MEMBER
    if not is_closer_role(role):
        raise HTTPException(status_code=403, detail="Réservé aux closers.")
    row = await db.get(MemberLeadClassification, classification_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Fiche introuvable.")
    if row.filtre not in CLOSER_POOL_FILTRES or row.assigned_closer_id != user.id:
        raise HTTPException(
            status_code=403,
            detail="Seules vos fiches « À closer » ou « Attente closing » attribuées peuvent être demandées pour le CRM.",
        )
    st = _crm_export_status(row)
    if st == "sent":
        raise HTTPException(status_code=400, detail="Cette fiche est déjà enregistrée comme envoyée vers le CRM.")
    if st == "pending":
        raise HTTPException(status_code=400, detail="Une demande d’envoi CRM est déjà en attente pour cette fiche.")
    now = utcnow()
    row.crm_export_status = "pending"
    row.crm_export_requested_at = now
    if st in ("realignement", "revoked"):
        row.crm_realignement_message = None
        row.crm_realignement_at = None
    row.updated_at = now
    await db.flush()
    await _log_activity(
        db,
        user_id=user.id,
        classification_id=row.id,
        action="crm_export_request",
        snapshot={"id": row.id, "status": "pending"},
    )
    await db.refresh(row)
    await broadcast_member_workspace("classement")
    return await _classement_response_row(db, row)


@router.post("/{classification_id}/release-to-base")
async def release_classification_to_base(
    db: DBSession,
    classification_id: int,
    user: User = Depends(get_current_user),
):
    """Remet le lead source en base centrale (statut nc) et supprime la fiche classement (soft-delete)."""
    row = await db.get(MemberLeadClassification, classification_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Fiche introuvable.")
    role = getattr(user, "role", None) or ROLE_MEMBER
    if not is_setter_role(role) or row.user_id != user.id:
        raise HTTPException(status_code=404, detail="Fiche introuvable.")
    if row.filtre != "non_contacte":
        raise HTTPException(
            status_code=400,
            detail="Seules les fiches « Non contacté » peuvent être remises en base centrale.",
        )
    snap: dict[str, Any] = {
        "id": row.id,
        "filtre": row.filtre,
        "source_lead_id": row.source_lead_id,
        "company_name": row.company_name,
    }
    if row.source_lead_id:
        lead = await db.get(Lead, row.source_lead_id)
        if lead:
            old = normalize_pipeline_status(getattr(lead, "status", None))
            lead.status = "nc"
            lead.updated_at = utcnow()
            await db.flush()
            await log_lead_status_event(
                db,
                lead.id,
                old,
                "nc",
                user.id,
                note="Remis en base centrale (depuis classement)",
            )
    row.deleted_at = utcnow()
    row.updated_at = utcnow()
    await db.flush()
    await _log_activity(
        db,
        user_id=user.id,
        classification_id=row.id,
        action="release_to_base",
        snapshot=snap,
    )
    await broadcast_member_workspace("classement")
    return {"ok": True}


@router.delete("/{classification_id}")
async def delete_classement(
    db: DBSession,
    classification_id: int,
    user: User = Depends(get_current_user),
):
    role = getattr(user, "role", None) or ROLE_MEMBER
    if is_pure_closer_role(role):
        raise HTTPException(
            status_code=403,
            detail="Les closers ne suppriment pas les fiches. Utilisez « Libérer » pour remettre une fiche dans le pool.",
        )
    row = await db.get(MemberLeadClassification, classification_id)
    if not row or row.user_id != user.id or row.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Fiche introuvable.")

    snap = {
        "id": row.id,
        "filtre": row.filtre,
        "source_lead_id": row.source_lead_id,
        "company_name": row.company_name,
    }
    row.deleted_at = utcnow()
    row.updated_at = utcnow()
    await db.flush()
    await _log_activity(
        db,
        user_id=user.id,
        classification_id=row.id,
        action="delete",
        snapshot=snap,
    )
    await broadcast_member_workspace("classement")
    return {"ok": True}

"""
Admin : consultation du classement membre et du journal d'activité.
"""
from __future__ import annotations

import json
import math
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import and_, func, not_, or_, select
from sqlalchemy.orm import selectinload

from app.api.member_classement import (
    ClientLegalPayload,
    _email_local_part,
    _load_users_by_ids,
    _role_display_fr,
)
from app.auth_deps import require_admin
from app.config import get_settings
from app.dependencies import DBSession
from db.base import utcnow
from db.models.member_classement import MemberClassementActivityLog, MemberLeadClassification
from db.models.user import User
from services.member_workspace_broadcast import broadcast_member_workspace

router = APIRouter(prefix="/admin/member-classement", tags=["admin-member-classement"], dependencies=[Depends(require_admin)])


def _client_legal_from_row(m: MemberLeadClassification) -> dict[str, Any]:
    raw = getattr(m, "client_legal_json", None)
    if not isinstance(raw, dict):
        raw = {}
    defaults = dict.fromkeys(ClientLegalPayload.model_fields, "")
    merged: dict[str, Any] = {**defaults}
    for k in defaults:
        v = raw.get(k)
        merged[k] = v if isinstance(v, str) else (str(v) if v is not None else "")
    return ClientLegalPayload.model_validate(merged).model_dump()


class AdminClassificationOut(BaseModel):
    id: int
    user_id: int
    user_email: str
    user_name: str
    user_role: str
    source_lead_id: int | None
    filtre: str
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
    delegation_notes: str = ""
    client_legal: dict[str, Any] = Field(default_factory=dict)
    deleted_at: str | None
    created_at: str
    updated_at: str
    # Prometteur : closer qui a claim la fiche (null = encore dans le pool partagé).
    assigned_closer_id: int | None = None
    assigned_closer_name: str | None = None
    assigned_closer_email: str | None = None
    crm_export_status: str = "none"
    crm_export_requested_at: str | None = None
    crm_export_sent_at: str | None = None
    crm_realignement_message: str | None = None
    crm_realignement_at: str | None = None
    crm_external_contact_id: str | None = None
    crm_external_company_id: str | None = None
    # Comme l’espace membre : préfixe e-mail + rôle (pas l’e-mail complet).
    owner_email_prefix: str = ""
    owner_role: str = ""
    delegated_by_email_prefix: str | None = None
    delegated_by_role: str | None = None
    delegated_at: str | None = None


class AdminClassificationListResponse(BaseModel):
    items: list[AdminClassificationOut]
    total: int
    page: int
    pages: int


class AdminActivityOut(BaseModel):
    id: int
    user_id: int
    user_email: str
    user_name: str
    user_role: str
    classification_id: int | None
    action: str
    snapshot: dict[str, Any] | None
    created_at: str


class AdminActivityListResponse(BaseModel):
    items: list[AdminActivityOut]
    total: int
    page: int
    pages: int


def _parse_workspace_role(role: str | None) -> str | None:
    if role is None or role == "":
        return None
    r = role.strip().lower()
    if r not in ("member", "setter", "closer"):
        raise HTTPException(status_code=400, detail="Paramètre role invalide (member, setter ou closer).")
    return r


VALID_FILTRES_ADMIN = frozenset({"non_contacte", "prometteur", "recontacter", "leads_perdu"})


def _admin_crm_status(m: MemberLeadClassification) -> str:
    s = getattr(m, "crm_export_status", None) or "none"
    return s if s in ("none", "pending", "sent", "realignement", "revoked") else "none"


async def _admin_log_activity(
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


def _row_to_admin_out(
    m: MemberLeadClassification,
    u: User,
    ac: User | None = None,
    delegated_by: User | None = None,
) -> AdminClassificationOut:
    if ac is None:
        ac = getattr(m, "assigned_closer", None)
    req_at = getattr(m, "crm_export_requested_at", None)
    sent_at = getattr(m, "crm_export_sent_at", None)
    real_at = getattr(m, "crm_realignement_at", None)
    # Même utilisateur setter (propriétaire) et closer attribué → un seul mail pour CrmNexus.
    if m.assigned_closer_id is not None and m.assigned_closer_id == m.user_id:
        closer_name_out = u.name
        closer_email_out = u.email
    elif ac is not None:
        closer_name_out = ac.name
        closer_email_out = ac.email
    else:
        closer_name_out = None
        closer_email_out = None
    owner_prefix = _email_local_part(u.email)
    owner_role_fr = _role_display_fr(u.role)
    del_prefix: str | None = None
    del_role: str | None = None
    del_at: str | None = None
    if delegated_by is not None:
        del_prefix = _email_local_part(delegated_by.email) or None
        del_role = _role_display_fr(delegated_by.role)
        da = getattr(m, "delegated_at", None)
        del_at = da.isoformat() if da else None
    return AdminClassificationOut(
        id=m.id,
        user_id=m.user_id,
        user_email=u.email,
        user_name=u.name,
        user_role=u.role or "member",
        source_lead_id=m.source_lead_id,
        filtre=m.filtre,
        company_name=m.company_name or "",
        url=m.url or "",
        primary_phone=m.primary_phone or "",
        sector=m.sector or "",
        notes=m.notes or "",
        resume_premier_appel=getattr(m, "resume_premier_appel", None) or "",
        info_second_appel=getattr(m, "info_second_appel", None) or "",
        resume_complement=getattr(m, "resume_complement", None) or "",
        raison_perte=getattr(m, "raison_perte", None) or "",
        resume_deuxieme_appel=getattr(m, "resume_deuxieme_appel", None) or "",
        closing_probleme=getattr(m, "closing_probleme", None) or "",
        closing_urgence=getattr(m, "closing_urgence", None) or "",
        closing_timing_rappel=getattr(m, "closing_timing_rappel", None) or "",
        delegation_notes=(getattr(m, "delegation_notes", None) or ""),
        client_legal=_client_legal_from_row(m),
        deleted_at=m.deleted_at.isoformat() if m.deleted_at else None,
        created_at=m.created_at.isoformat() if m.created_at else "",
        updated_at=m.updated_at.isoformat() if m.updated_at else "",
        assigned_closer_id=m.assigned_closer_id,
        assigned_closer_name=closer_name_out,
        assigned_closer_email=closer_email_out,
        crm_export_status=_admin_crm_status(m),
        crm_export_requested_at=req_at.isoformat() if req_at else None,
        crm_export_sent_at=sent_at.isoformat() if sent_at else None,
        crm_realignement_message=getattr(m, "crm_realignement_message", None),
        crm_realignement_at=real_at.isoformat() if real_at else None,
        crm_external_contact_id=getattr(m, "crm_external_contact_id", None),
        crm_external_company_id=getattr(m, "crm_external_company_id", None),
        owner_email_prefix=owner_prefix,
        owner_role=owner_role_fr,
        delegated_by_email_prefix=del_prefix,
        delegated_by_role=del_role,
        delegated_at=del_at,
    )


def _legal_has_any_clause():
    """Au moins un champ client_legal_json non vide (SQLite json_extract)."""
    m = MemberLeadClassification
    parts = []
    for key in ClientLegalPayload.model_fields:
        expr = func.json_extract(m.client_legal_json, f"$.{key}")
        trimmed = func.trim(func.coalesce(expr, ""))
        parts.append(trimmed != "")
    return or_(*parts) if parts else False


def _legal_all_empty_clause():
    """Aucun champ client_legal utile (tous vides ou JSON absent)."""
    m = MemberLeadClassification
    parts = []
    for key in ClientLegalPayload.model_fields:
        expr = func.json_extract(m.client_legal_json, f"$.{key}")
        trimmed = func.trim(func.coalesce(expr, ""))
        parts.append(trimmed == "")
    return and_(*parts) if parts else True


def _apply_classification_filters(
    *,
    filtre_cat: str | None,
    fiche_status: str | None,
    include_deleted: bool,
    pm_assignation: str | None,
    legal_complete: bool | None,
    premier_appel: str | None,
    second_appel: str | None,
    crm_export_status: str | None = None,
) -> list[Any]:
    """Retourne une liste de prédicats SQLAlchemy pour MemberLeadClassification (+ jointure User déjà faite)."""
    m = MemberLeadClassification
    conds: list[Any] = []

    # Statut soft-delete
    if fiche_status:
        fs = fiche_status.strip().lower()
        if fs not in ("active", "deleted", "all"):
            raise HTTPException(status_code=400, detail="fiche_status doit être active, deleted ou all.")
        if fs == "active":
            conds.append(m.deleted_at.is_(None))
        elif fs == "deleted":
            conds.append(m.deleted_at.isnot(None))
    else:
        if not include_deleted:
            conds.append(m.deleted_at.is_(None))

    if filtre_cat:
        fc = filtre_cat.strip().lower()
        if fc not in VALID_FILTRES_ADMIN:
            raise HTTPException(status_code=400, detail="filtre de catégorie invalide.")
        conds.append(m.filtre == fc)

    # Pool prometteur / assigné (uniquement avec catégorie prometteur ou sans filtre cat → on restreint à prometteur)
    if pm_assignation and pm_assignation != "any":
        pa = pm_assignation.strip().lower()
        if pa not in ("pool", "assigned"):
            raise HTTPException(status_code=400, detail="pm_assignation doit être any, pool ou assigned.")
        if filtre_cat and filtre_cat.strip().lower() != "prometteur":
            raise HTTPException(
                status_code=400,
                detail="pm_assignation (pool/assigned) nécessite filtre=prometteur ou aucun filtre catégorie.",
            )
        conds.append(m.filtre == "prometteur")
        if pa == "pool":
            conds.append(m.assigned_closer_id.is_(None))
        else:
            conds.append(m.assigned_closer_id.isnot(None))

    # Infos légales complètes (au moins un champ renseigné)
    if legal_complete is True:
        conds.append(_legal_has_any_clause())
    elif legal_complete is False:
        conds.append(_legal_all_empty_clause())

    pa_trim = func.trim(m.resume_premier_appel)
    if premier_appel and premier_appel != "any":
        pr = premier_appel.strip().lower()
        if pr not in ("yes", "no"):
            raise HTTPException(status_code=400, detail="premier_appel doit être any, yes ou no.")
        if pr == "yes":
            conds.append(and_(pa_trim != "", pa_trim.isnot(None)))
        else:
            conds.append(or_(pa_trim == "", pa_trim.is_(None)))

    i2 = func.trim(m.info_second_appel)
    r2 = func.trim(m.resume_deuxieme_appel)
    second_nonempty = or_(and_(i2 != "", i2.isnot(None)), and_(r2 != "", r2.isnot(None)))
    if second_appel and second_appel != "any":
        sa = second_appel.strip().lower()
        if sa not in ("yes", "no"):
            raise HTTPException(status_code=400, detail="second_appel doit être any, yes ou no.")
        if sa == "yes":
            conds.append(second_nonempty)
        else:
            conds.append(not_(second_nonempty))

    if crm_export_status and crm_export_status.strip().lower() not in ("", "any"):
        ces = crm_export_status.strip().lower()
        if ces not in ("none", "pending", "sent", "realignement", "revoked"):
            raise HTTPException(
                status_code=400,
                detail="crm_export_status doit être any, none, pending, sent, realignement ou revoked.",
            )
        conds.append(m.crm_export_status == ces)

    return conds


@router.get("/classifications", response_model=AdminClassificationListResponse)
async def admin_list_classifications(
    db: DBSession,
    page: int = Query(1, ge=1),
    size: int = Query(50, ge=1, le=200),
    user_id: int | None = Query(None, description="Filtrer par membre"),
    filtre: str | None = Query(None),
    include_deleted: bool = Query(False, description="Inclure les fiches supprimées (soft delete)"),
    fiche_status: str | None = Query(
        None,
        description="active | deleted | all — prioritaire sur include_deleted si renseigné",
    ),
    role: str | None = Query(None, description="Filtrer par rôle collaborateur (member, setter, closer)"),
    pm_assignation: str | None = Query(
        None,
        description="any | pool | assigned — uniquement pour filtre=prometteur (ou sans filtre cat. → prometteur)",
    ),
    legal_complete: bool | None = Query(None, description="True = au moins une info légale renseignée"),
    premier_appel: str | None = Query(None, description="any | yes | no — compte rendu 1er appel"),
    second_appel: str | None = Query(None, description="any | yes | no — second appel / 2e compte rendu"),
    crm_export_status: str | None = Query(
        None,
        description="any | none | pending | sent | realignement | revoked — workflow envoi CrmNexus",
    ),
):
    wr = _parse_workspace_role(role)
    extra = _apply_classification_filters(
        filtre_cat=filtre,
        fiche_status=fiche_status,
        include_deleted=include_deleted,
        pm_assignation=pm_assignation,
        legal_complete=legal_complete,
        premier_appel=premier_appel or "any",
        second_appel=second_appel or "any",
        crm_export_status=crm_export_status,
    )

    count_stmt = select(func.count()).select_from(MemberLeadClassification).join(User, MemberLeadClassification.user_id == User.id)
    if user_id is not None:
        count_stmt = count_stmt.where(MemberLeadClassification.user_id == user_id)
    if wr is not None:
        count_stmt = count_stmt.where(User.role == wr)
    for pred in extra:
        count_stmt = count_stmt.where(pred)
    total = (await db.execute(count_stmt)).scalar_one() or 0
    pages = max(1, math.ceil(total / size)) if total else 1

    base = (
        select(MemberLeadClassification, User)
        .join(User, MemberLeadClassification.user_id == User.id)
        .options(selectinload(MemberLeadClassification.assigned_closer))
    )
    if user_id is not None:
        base = base.where(MemberLeadClassification.user_id == user_id)
    if wr is not None:
        base = base.where(User.role == wr)
    for pred in extra:
        base = base.where(pred)

    q = base.order_by(MemberLeadClassification.updated_at.desc()).offset((page - 1) * size).limit(size)
    result = await db.execute(q)
    rows = result.all()

    delegated_ids = {m.delegated_by_user_id for m, _ in rows if getattr(m, "delegated_by_user_id", None)}
    delegated_map = await _load_users_by_ids(db, delegated_ids)

    items: list[AdminClassificationOut] = []
    for m, u in rows:
        did = getattr(m, "delegated_by_user_id", None)
        d_user = delegated_map.get(did) if did else None
        items.append(_row_to_admin_out(m, u, m.assigned_closer, d_user))

    return AdminClassificationListResponse(items=items, total=total, page=page, pages=pages)


@router.get("/activity", response_model=AdminActivityListResponse)
async def admin_list_activity(
    db: DBSession,
    page: int = Query(1, ge=1),
    size: int = Query(50, ge=1, le=200),
    user_id: int | None = Query(None),
    role: str | None = Query(None, description="Filtrer par rôle collaborateur (member, setter, closer)"),
):
    wr = _parse_workspace_role(role)
    count_act = select(func.count()).select_from(MemberClassementActivityLog).join(User, MemberClassementActivityLog.user_id == User.id)
    if user_id is not None:
        count_act = count_act.where(MemberClassementActivityLog.user_id == user_id)
    if wr is not None:
        count_act = count_act.where(User.role == wr)
    total = (await db.execute(count_act)).scalar_one() or 0
    pages = max(1, math.ceil(total / size)) if total else 1

    base = select(MemberClassementActivityLog, User).join(User, MemberClassementActivityLog.user_id == User.id)
    if user_id is not None:
        base = base.where(MemberClassementActivityLog.user_id == user_id)
    if wr is not None:
        base = base.where(User.role == wr)

    q = base.order_by(MemberClassementActivityLog.created_at.desc()).offset((page - 1) * size).limit(size)
    result = await db.execute(q)
    rows = result.all()

    items: list[AdminActivityOut] = []
    for log, u in rows:
        snap: dict[str, Any] | None = None
        if log.snapshot_json:
            try:
                snap = json.loads(log.snapshot_json)
            except json.JSONDecodeError:
                snap = None
        items.append(
            AdminActivityOut(
                id=log.id,
                user_id=log.user_id,
                user_email=u.email,
                user_name=u.name,
                user_role=u.role or "member",
                classification_id=log.classification_id,
                action=log.action,
                snapshot=snap,
                created_at=log.created_at.isoformat() if log.created_at else "",
            )
        )

    return AdminActivityListResponse(items=items, total=total, page=page, pages=pages)


class CrmRealignementBody(BaseModel):
    message: str = Field(..., min_length=1, max_length=8000)


class CrmMarkSentBody(BaseModel):
    """Identifiants CrmNexus après POST réussi — nécessaires pour révoquer (DELETE contact)."""

    crm_contact_id: str | None = None
    crm_company_id: str | None = None


class CrmRevokeSentBody(BaseModel):
    """Message au closer + option pour révoquer sans appeler le CRM (fiches sans identifiants)."""

    message: str = Field(..., min_length=1, max_length=8000)
    force_without_crm_delete: bool = False


async def _integration_delete_crm_contact(company_id: str, contact_id: str) -> None:
    s = get_settings()
    base = (s.integration_crm_base_url or "").strip() or "http://127.0.0.1:3100"
    base = base.rstrip("/")
    key = (s.integration_api_key or "").strip()
    if not key:
        raise HTTPException(
            status_code=503,
            detail="Intégration CRM inactive : définissez INTEGRATION_API_KEY sur le backend (même clé que le proxy Next / CrmNexus local). URL par défaut : http://127.0.0.1:3100.",
        )
    url = f"{base}/api/integration/leads"
    async with httpx.AsyncClient(timeout=45.0) as client:
        r = await client.delete(
            url,
            params={"companyId": company_id, "contactId": contact_id},
            headers={"X-Integration-Key": key},
        )
    if r.status_code in (204, 404):
        return
    err_txt = r.text or r.reason_phrase
    try:
        err_json = r.json()
        if isinstance(err_json, dict) and err_json.get("error"):
            err_txt = str(err_json["error"])
    except Exception:
        pass
    raise HTTPException(
        status_code=502,
        detail=f"Échec suppression CRM ({r.status_code}): {err_txt}",
    )


@router.post("/classifications/{classification_id}/crm-realignement", response_model=AdminClassificationOut)
async def admin_crm_realignement(
    db: DBSession,
    classification_id: int,
    body: CrmRealignementBody,
    admin_user: User = Depends(require_admin),
):
    """Admin : renvoie la fiche au closer avec la liste des éléments manquants avant envoi CRM."""
    row = await db.get(MemberLeadClassification, classification_id)
    if not row:
        raise HTTPException(status_code=404, detail="Fiche introuvable.")
    if _admin_crm_status(row) != "pending":
        raise HTTPException(
            status_code=400,
            detail="Réalignement possible uniquement pour une demande d’envoi CRM en attente.",
        )
    now = utcnow()
    row.crm_export_status = "realignement"
    row.crm_realignement_message = body.message.strip()
    row.crm_realignement_at = now
    row.updated_at = now
    await db.flush()
    await _admin_log_activity(
        db,
        user_id=admin_user.id,
        classification_id=row.id,
        action="crm_realignement",
        snapshot={"classification_id": row.id},
    )
    await db.refresh(row)
    u = await db.get(User, row.user_id)
    ac = await db.get(User, row.assigned_closer_id) if row.assigned_closer_id else None
    did = getattr(row, "delegated_by_user_id", None)
    delegated = await db.get(User, did) if did else None
    if not u:
        raise HTTPException(status_code=500, detail="Utilisateur propriétaire introuvable.")
    await broadcast_member_workspace("classement")
    return _row_to_admin_out(row, u, ac, delegated)


@router.post("/classifications/{classification_id}/crm-mark-sent", response_model=AdminClassificationOut)
async def admin_crm_mark_sent(
    db: DBSession,
    classification_id: int,
    body: CrmMarkSentBody = CrmMarkSentBody(),
    admin_user: User = Depends(require_admin),
):
    """Admin : enregistre la fiche comme envoyée vers CrmNexus (après POST réussi côté intégration)."""
    row = await db.get(MemberLeadClassification, classification_id)
    if not row:
        raise HTTPException(status_code=404, detail="Fiche introuvable.")
    if _admin_crm_status(row) == "sent":
        raise HTTPException(status_code=400, detail="Cette fiche est déjà marquée comme envoyée au CRM.")
    now = utcnow()
    row.crm_export_status = "sent"
    row.crm_export_sent_at = now
    row.crm_realignement_message = None
    row.crm_realignement_at = None
    cid = (body.crm_contact_id or "").strip() or None
    coid = (body.crm_company_id or "").strip() or None
    row.crm_external_contact_id = cid
    row.crm_external_company_id = coid
    row.filtre = "deal_crm_complete"
    row.updated_at = now
    await db.flush()
    await _admin_log_activity(
        db,
        user_id=admin_user.id,
        classification_id=row.id,
        action="crm_mark_sent",
        snapshot={"classification_id": row.id, "crm_contact_id": cid, "crm_company_id": coid},
    )
    await db.refresh(row)
    u = await db.get(User, row.user_id)
    ac = await db.get(User, row.assigned_closer_id) if row.assigned_closer_id else None
    did = getattr(row, "delegated_by_user_id", None)
    delegated = await db.get(User, did) if did else None
    if not u:
        raise HTTPException(status_code=500, detail="Utilisateur propriétaire introuvable.")
    await broadcast_member_workspace("classement")
    return _row_to_admin_out(row, u, ac, delegated)


@router.post("/classifications/{classification_id}/crm-revoke-sent", response_model=AdminClassificationOut)
async def admin_crm_revoke_sent(
    db: DBSession,
    classification_id: int,
    body: CrmRevokeSentBody,
    admin_user: User = Depends(require_admin),
):
    """Admin : supprime le contact côté CrmNexus (si identifiants connus) et renvoie la fiche au closer avec un message."""
    row = await db.get(MemberLeadClassification, classification_id)
    if not row:
        raise HTTPException(status_code=404, detail="Fiche introuvable.")
    if _admin_crm_status(row) != "sent":
        raise HTTPException(
            status_code=400,
            detail="Révocation possible uniquement pour une fiche déjà marquée comme envoyée au CRM.",
        )
    ext_cid = (getattr(row, "crm_external_contact_id", None) or "").strip()
    ext_coid = (getattr(row, "crm_external_company_id", None) or "").strip()
    if ext_cid and ext_coid and not body.force_without_crm_delete:
        await _integration_delete_crm_contact(ext_coid, ext_cid)
    elif not body.force_without_crm_delete and (not ext_cid or not ext_coid):
        raise HTTPException(
            status_code=400,
            detail="Aucun identifiant CRM enregistré pour cette fiche. Cochez « forcer sans appel CRM » ou supprimez le contact manuellement dans CrmNexus.",
        )
    now = utcnow()
    row.crm_export_status = "revoked"
    row.crm_export_sent_at = None
    row.crm_realignement_message = body.message.strip()
    row.crm_realignement_at = now
    row.crm_external_contact_id = None
    row.crm_external_company_id = None
    row.filtre = "attente_closing"
    row.updated_at = now
    await db.flush()
    await _admin_log_activity(
        db,
        user_id=admin_user.id,
        classification_id=row.id,
        action="crm_revoke_sent",
        snapshot={"classification_id": row.id},
    )
    await db.refresh(row)
    u = await db.get(User, row.user_id)
    ac = await db.get(User, row.assigned_closer_id) if row.assigned_closer_id else None
    did = getattr(row, "delegated_by_user_id", None)
    delegated = await db.get(User, did) if did else None
    if not u:
        raise HTTPException(status_code=500, detail="Utilisateur propriétaire introuvable.")
    await broadcast_member_workspace("classement")
    return _row_to_admin_out(row, u, ac, delegated)

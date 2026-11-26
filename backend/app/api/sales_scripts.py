"""
Scripts de vente marketing — lecture espace membre + CRUD admin.
"""
from __future__ import annotations

from collections import defaultdict
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select

from app.auth_deps import get_current_user, require_admin
from app.dependencies import DBSession
from db.base import utcnow
from db.models.member_classement import MemberLeadClassification
from db.models.sales_script import SalesScript
from db.models.user import User

router = APIRouter(prefix="/sales-scripts", tags=["sales-scripts"])

admin_router = APIRouter(
    prefix="/admin/sales-scripts",
    tags=["admin-sales-scripts"],
    dependencies=[Depends(require_admin)],
)


class SalesScriptOut(BaseModel):
    id: int
    sector: str
    role_target: str
    hook_index: int
    variant_label: str
    content: str
    is_active: bool

    model_config = {"from_attributes": True}


class SalesScriptOutWithUsage(SalesScriptOut):
    usage_count: int = 0


class SalesScriptAnalyticsOut(BaseModel):
    """Répartition des fiches classement par script (filtre + CRM) pour l’admin."""

    script_id: int
    sector: str
    role_target: str
    hook_index: int
    variant_label: str
    is_active: bool
    total: int
    non_contacte: int
    prometteur: int
    attente_closing: int
    recontacter: int
    leads_perdu: int
    crm_none: int
    crm_pending: int
    crm_sent: int
    crm_realignement: int
    crm_revoked: int


class SalesScriptCreate(BaseModel):
    sector: str = Field(..., min_length=1, max_length=64)
    role_target: Literal["setter", "closer", "both"] = "both"
    hook_index: int = Field(..., ge=1, le=3)
    variant_label: str = Field(default="", max_length=160)
    content: str = Field(..., min_length=1)
    is_active: bool = True


class SalesScriptUpdate(BaseModel):
    sector: str | None = Field(None, min_length=1, max_length=64)
    role_target: Literal["setter", "closer", "both"] | None = None
    hook_index: int | None = Field(None, ge=1, le=3)
    variant_label: str | None = Field(None, max_length=160)
    content: str | None = Field(None, min_length=1)
    is_active: bool | None = None


@router.get("", response_model=list[SalesScriptOut])
async def list_sales_scripts(
    db: DBSession,
    user: User = Depends(get_current_user),
    sector: str | None = None,
    for_role: Literal["setter", "closer"] | None = None,
):
    """Liste les scripts actifs, filtrables par secteur et rôle (setter / closer + both)."""
    _ = user
    q = select(SalesScript).where(SalesScript.is_active.is_(True))
    if sector:
        q = q.where(SalesScript.sector == sector.strip())
    if for_role:
        q = q.where(or_(SalesScript.role_target == for_role, SalesScript.role_target == "both"))
    q = q.order_by(SalesScript.sector, SalesScript.hook_index, SalesScript.role_target)
    result = await db.execute(q)
    return list(result.scalars().all())


@admin_router.get("", response_model=list[SalesScriptOutWithUsage])
async def admin_list_sales_scripts(db: DBSession):
    """Liste complète + nombre de fiches classement liées (analytics)."""
    result = await db.execute(select(SalesScript).order_by(SalesScript.sector, SalesScript.hook_index, SalesScript.id))
    scripts = list(result.scalars().all())
    if not scripts:
        return []
    ids = [s.id for s in scripts]
    cnt_res = await db.execute(
        select(MemberLeadClassification.script_used_id, func.count())
        .where(
            MemberLeadClassification.script_used_id.in_(ids),
            MemberLeadClassification.deleted_at.is_(None),
        )
        .group_by(MemberLeadClassification.script_used_id)
    )
    counts = {row[0]: int(row[1]) for row in cnt_res.all()}
    return [
        SalesScriptOutWithUsage(
            id=s.id,
            sector=s.sector,
            role_target=s.role_target,
            hook_index=s.hook_index,
            variant_label=s.variant_label,
            content=s.content,
            is_active=s.is_active,
            usage_count=counts.get(s.id, 0),
        )
        for s in scripts
    ]


@admin_router.get("/analytics", response_model=list[SalesScriptAnalyticsOut])
async def admin_sales_scripts_analytics(db: DBSession):
    """Par script : volumes par colonne classement et par statut d’export CRM."""
    scripts_result = await db.execute(select(SalesScript).order_by(SalesScript.sector, SalesScript.hook_index, SalesScript.id))
    scripts = list(scripts_result.scalars().all())
    if not scripts:
        return []

    m = MemberLeadClassification
    filtre_rows = (
        await db.execute(
            select(m.script_used_id, m.filtre, func.count())
            .where(m.deleted_at.is_(None), m.script_used_id.isnot(None))
            .group_by(m.script_used_id, m.filtre)
        )
    ).all()
    by_filtre: dict[int, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for sid, filt, cnt in filtre_rows:
        by_filtre[int(sid)][str(filt)] = int(cnt)

    crm_rows = (
        await db.execute(
            select(m.script_used_id, m.crm_export_status, func.count())
            .where(m.deleted_at.is_(None), m.script_used_id.isnot(None))
            .group_by(m.script_used_id, m.crm_export_status)
        )
    ).all()
    by_crm: dict[int, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for sid, st, cnt in crm_rows:
        key = str(st or "none")
        if key not in ("none", "pending", "sent", "realignement", "revoked"):
            key = "none"
        by_crm[int(sid)][key] = int(cnt)

    out: list[SalesScriptAnalyticsOut] = []
    for s in scripts:
        fmap = by_filtre.get(s.id, {})
        total = sum(fmap.values())
        cmap = by_crm.get(s.id, {})
        out.append(
            SalesScriptAnalyticsOut(
                script_id=s.id,
                sector=s.sector,
                role_target=s.role_target,
                hook_index=s.hook_index,
                variant_label=s.variant_label,
                is_active=s.is_active,
                total=total,
                non_contacte=int(fmap.get("non_contacte", 0)),
                prometteur=int(fmap.get("prometteur", 0)),
                attente_closing=int(fmap.get("attente_closing", 0)),
                recontacter=int(fmap.get("recontacter", 0)),
                leads_perdu=int(fmap.get("leads_perdu", 0)),
                crm_none=int(cmap.get("none", 0)),
                crm_pending=int(cmap.get("pending", 0)),
                crm_sent=int(cmap.get("sent", 0)),
                crm_realignement=int(cmap.get("realignement", 0)),
                crm_revoked=int(cmap.get("revoked", 0)),
            )
        )
    return out


@admin_router.post("", response_model=SalesScriptOut)
async def admin_create_sales_script(db: DBSession, body: SalesScriptCreate):
    row = SalesScript(
        sector=body.sector.strip(),
        role_target=body.role_target,
        hook_index=body.hook_index,
        variant_label=body.variant_label.strip(),
        content=body.content.strip(),
        is_active=body.is_active,
    )
    db.add(row)
    await db.flush()
    await db.refresh(row)
    return row


@admin_router.patch("/{script_id}", response_model=SalesScriptOut)
async def admin_patch_sales_script(db: DBSession, script_id: int, body: SalesScriptUpdate):
    row = await db.get(SalesScript, script_id)
    if not row:
        raise HTTPException(status_code=404, detail="Script introuvable.")
    data = body.model_dump(exclude_unset=True)
    if "sector" in data and data["sector"] is not None:
        row.sector = data["sector"].strip()
    if "role_target" in data:
        row.role_target = data["role_target"]
    if "hook_index" in data:
        row.hook_index = data["hook_index"]
    if "variant_label" in data and data["variant_label"] is not None:
        row.variant_label = data["variant_label"].strip()
    if "content" in data and data["content"] is not None:
        row.content = data["content"].strip()
    if "is_active" in data:
        row.is_active = bool(data["is_active"])
    row.updated_at = utcnow()
    await db.flush()
    await db.refresh(row)
    return row


@admin_router.delete("/{script_id}")
async def admin_delete_sales_script(db: DBSession, script_id: int):
    row = await db.get(SalesScript, script_id)
    if not row:
        raise HTTPException(status_code=404, detail="Script introuvable.")
    await db.delete(row)
    await db.flush()
    return {"ok": True}

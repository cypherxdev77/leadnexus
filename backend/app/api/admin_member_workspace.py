"""
Admin : vue agrégée espace membre (setters / closers) — classement, tâches, productivité, secteurs.
"""
from __future__ import annotations

from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import case, distinct, func, or_, select

from app.api.member_classement import (
    _classification_display_key_expr,
    _count_base_pipeline_status,
    _count_closer_attente_pool,
    _count_closer_prom_pool,
    _count_user_filtre,
)
from app.api.member_dashboard import (
    CrmExportSummaryOut,
    _count_prometteur_classifications,
    _crm_export_counts_for_closer,
)
from app.auth_deps import (
    is_closer_role,
    is_setter_role,
    normalize_role,
    require_admin,
    WORKSPACE_ROLES,
)
from app.dependencies import DBSession
from db.base import utcnow
from db.models.member_classement import MemberLeadClassification
from db.models.user import User
from db.models.user_performance import UserPerformance
from services.member_productivity_service import count_prometteur_marks_since, count_task_columns

router = APIRouter(prefix="/admin/member-workspace", tags=["admin-member-workspace"], dependencies=[Depends(require_admin)])

WINDOW_MINUTES = 60

TeamFilter = Literal["all", "setter", "closer"]


class TaskStatsOut(BaseModel):
    todo: int
    doing: int
    done: int


class ProductivityOut(BaseModel):
    window_minutes: int
    marks_last_hour: int
    marks_per_hour: float


class ClassementSnapshotOut(BaseModel):
    non_contacte: int
    prometteur: int
    attente_closing: int
    recontacter: int
    leads_perdu: int


class GlobalTotalsOut(BaseModel):
    """Totaux globaux classement + base centrale (même périmètre que les membres)."""

    non_contacte: int
    prometteur: int
    attente_closing: int
    recontacter: int
    leads_perdu: int
    rdv: int
    kol: int


class SectorSliceOut(BaseModel):
    sector: str
    count: int


class WorkspaceMemberRowOut(BaseModel):
    user_id: int
    name: str
    email: str
    role: str
    classement: ClassementSnapshotOut
    tasks: TaskStatsOut
    productivity: ProductivityOut
    lifetime_marks_prometteur: int


class AdminMemberWorkspaceOverviewOut(BaseModel):
    window_minutes: int
    team_filter: TeamFilter
    totals: GlobalTotalsOut
    marks_last_hour_global: int
    marks_per_hour_global: float
    sectors: list[SectorSliceOut]
    members: list[WorkspaceMemberRowOut]


class AdminMemberWorkspaceMemberDetailOut(BaseModel):
    """Détail aligné sur le dashboard membre + métriques closer (CRM)."""

    window_minutes: int
    user_id: int
    name: str
    email: str
    role: str
    classement: ClassementSnapshotOut
    tasks: TaskStatsOut
    productivity: ProductivityOut
    lifetime_marks_prometteur: int
    prometteur_active_count: int
    crm_export: CrmExportSummaryOut | None = None


async def _count_global_filtre(db, filtre: str) -> int:
    key = _classification_display_key_expr()
    q = select(func.count(distinct(key))).where(
        MemberLeadClassification.filtre == filtre,
        MemberLeadClassification.deleted_at.is_(None),
    )
    r = await db.execute(q)
    return int(r.scalar_one() or 0)


async def _sector_breakdown(db) -> list[SectorSliceOut]:
    key = _classification_display_key_expr()
    sector_expr = case(
        (
            or_(MemberLeadClassification.sector.is_(None), MemberLeadClassification.sector == ""),
            "(Sans secteur)",
        ),
        else_=MemberLeadClassification.sector,
    )
    q = (
        select(sector_expr, func.count(distinct(key)))
        .where(MemberLeadClassification.deleted_at.is_(None))
        .group_by(sector_expr)
        .order_by(func.count(distinct(key)).desc())
    )
    r = await db.execute(q)
    return [SectorSliceOut(sector=str(row[0]), count=int(row[1] or 0)) for row in r.all()]


def _user_matches_team_filter(user: User, team: TeamFilter) -> bool:
    r = normalize_role(user.role)
    if r not in WORKSPACE_ROLES:
        return False
    if team == "all":
        return True
    if team == "setter":
        return is_setter_role(user.role)
    if team == "closer":
        return is_closer_role(user.role)
    return True


async def _build_workspace_member_row(
    db: DBSession,
    u: User,
    *,
    since,
    hours: float,
) -> WorkspaceMemberRowOut:
    tasks = await count_task_columns(db, u.id)
    marks_u = await count_prometteur_marks_since(db, user_id=u.id, since=since)
    mph_u = round(marks_u / hours, 4) if hours else 0.0

    perf_row = await db.get(UserPerformance, u.id)
    lifetime = perf_row.lifetime_prometteur_enters if perf_row else 0

    if is_closer_role(u.role):
        pool_pm = await _count_closer_prom_pool(db, u.id)
        pool_ac = await _count_closer_attente_pool(db, u.id)
        cls = ClassementSnapshotOut(
            non_contacte=0,
            prometteur=pool_pm,
            attente_closing=pool_ac,
            recontacter=0,
            leads_perdu=0,
        )
    else:
        cls = ClassementSnapshotOut(
            non_contacte=await _count_user_filtre(db, u.id, "non_contacte"),
            prometteur=await _count_user_filtre(db, u.id, "prometteur"),
            attente_closing=await _count_user_filtre(db, u.id, "attente_closing"),
            recontacter=await _count_user_filtre(db, u.id, "recontacter"),
            leads_perdu=await _count_user_filtre(db, u.id, "leads_perdu"),
        )

    return WorkspaceMemberRowOut(
        user_id=u.id,
        name=u.name,
        email=u.email,
        role=normalize_role(u.role),
        classement=cls,
        tasks=TaskStatsOut(todo=tasks["todo"], doing=tasks["doing"], done=tasks["done"]),
        productivity=ProductivityOut(
            window_minutes=WINDOW_MINUTES,
            marks_last_hour=marks_u,
            marks_per_hour=mph_u,
        ),
        lifetime_marks_prometteur=lifetime,
    )


@router.get("/overview", response_model=AdminMemberWorkspaceOverviewOut)
async def admin_member_workspace_overview(
    db: DBSession,
    team: TeamFilter = Query("all", description="Filtrer la liste : all | setter | closer"),
):
    now = utcnow()
    since = now - timedelta(minutes=WINDOW_MINUTES)
    hours = WINDOW_MINUTES / 60.0

    nc = await _count_global_filtre(db, "non_contacte")
    pm = await _count_global_filtre(db, "prometteur")
    ac_g = await _count_global_filtre(db, "attente_closing")
    rc = await _count_global_filtre(db, "recontacter")
    lp = await _count_global_filtre(db, "leads_perdu")
    rdv = await _count_base_pipeline_status(db, "rdv")
    kol = await _count_base_pipeline_status(db, "kol")

    marks_all = await count_prometteur_marks_since(db, user_id=None, since=since)
    mph_global = round(marks_all / hours, 4) if hours else 0.0

    sectors = await _sector_breakdown(db)

    result = await db.execute(select(User).order_by(User.name.asc()))
    users_all = result.scalars().all()
    members: list[WorkspaceMemberRowOut] = []

    for u in users_all:
        if not _user_matches_team_filter(u, team):
            continue
        row = await _build_workspace_member_row(db, u, since=since, hours=hours)
        members.append(row)

    return AdminMemberWorkspaceOverviewOut(
        window_minutes=WINDOW_MINUTES,
        team_filter=team,
        totals=GlobalTotalsOut(
            non_contacte=nc,
            prometteur=pm,
            attente_closing=ac_g,
            recontacter=rc,
            leads_perdu=lp,
            rdv=rdv,
            kol=kol,
        ),
        marks_last_hour_global=marks_all,
        marks_per_hour_global=mph_global,
        sectors=sectors,
        members=members,
    )


@router.get("/members/{user_id}", response_model=AdminMemberWorkspaceMemberDetailOut)
async def admin_member_workspace_member_detail(db: DBSession, user_id: int):
    u = await db.get(User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")
    r = normalize_role(u.role)
    if r not in WORKSPACE_ROLES:
        raise HTTPException(status_code=404, detail="Pas un compte espace collaborateur.")

    now = utcnow()
    since = now - timedelta(minutes=WINDOW_MINUTES)
    hours = WINDOW_MINUTES / 60.0

    row = await _build_workspace_member_row(db, u, since=since, hours=hours)
    prom_active = await _count_prometteur_classifications(db, u)
    crm: CrmExportSummaryOut | None = None
    if is_closer_role(u.role):
        crm = await _crm_export_counts_for_closer(db, u.id)

    return AdminMemberWorkspaceMemberDetailOut(
        window_minutes=WINDOW_MINUTES,
        user_id=row.user_id,
        name=row.name,
        email=row.email,
        role=row.role,
        classement=row.classement,
        tasks=row.tasks,
        productivity=row.productivity,
        lifetime_marks_prometteur=row.lifetime_marks_prometteur,
        prometteur_active_count=prom_active,
        crm_export=crm,
    )

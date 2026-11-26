"""
Vérification automatisée des features setters/closers (API).

Base SQLite temporaire + init_db (seed scripts). Pas de serveur réseau.

Lancement :
  cd backend && uv run python -m pytest tests/integration/test_setters_closers_features.py -v
"""
from __future__ import annotations

import hashlib
import os
import tempfile

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

# Base dédiée AVANT tout import de db.session / app.main
_fd, _VERIFY_DB_PATH = tempfile.mkstemp(suffix=".db")
os.close(_fd)
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{_VERIFY_DB_PATH}"

from app.config import get_settings  # noqa: E402

get_settings.cache_clear()

pytestmark = [pytest.mark.integration]


def _auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture(scope="module")
async def client() -> AsyncClient:
    from app.main import app

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test", timeout=30.0) as ac:
        yield ac


@pytest_asyncio.fixture(scope="module")
async def seeded_users(client: AsyncClient):
    """init_db + utilisateurs admin / setter / closer / setter_closer + lead + fiches."""
    from app.auth import create_access_token, hash_password
    from db.models.lead import Lead
    from db.models.member_classement import MemberLeadClassification
    from db.models.user import User
    from db.session import AsyncSessionLocal, init_db

    await init_db()

    async with AsyncSessionLocal() as db:
        admin = User(
            email="admin-verify@test.local",
            name="Admin Verify",
            password_hash=hash_password("verify-pass-12"),
            role="admin",
        )
        setter = User(
            email="setter-verify@test.local",
            name="Setter Verify",
            password_hash=hash_password("verify-pass-12"),
            role="setter",
        )
        closer = User(
            email="closer-verify@test.local",
            name="Closer Verify",
            password_hash=hash_password("verify-pass-12"),
            role="closer",
        )
        dual = User(
            email="dual-verify@test.local",
            name="Dual Verify",
            password_hash=hash_password("verify-pass-12"),
            role="setter_closer",
        )
        db.add_all([admin, setter, closer, dual])
        await db.flush()

        url = "https://verify-lead.test"
        h = hashlib.sha256(url.encode()).hexdigest()
        lead = Lead(
            url=url,
            url_hash=h,
            company_name="Verify Co",
            status="nc",
        )
        db.add(lead)
        await db.flush()

        nc_row = MemberLeadClassification(
            user_id=setter.id,
            source_lead_id=lead.id,
            filtre="non_contacte",
            company_name="NC Fiche",
            url="",
            primary_phone="",
            sector="restaurant",
            notes="notes obligatoires pour NC",
        )
        pm_row = MemberLeadClassification(
            user_id=setter.id,
            source_lead_id=None,
            filtre="prometteur",
            company_name="PM Fiche",
            url="",
            primary_phone="",
            sector="restaurant",
            notes="",
            resume_premier_appel="résumé",
            closing_probleme="problème",
            closing_urgence="faible",
            closing_timing_rappel="lundi",
        )
        db.add_all([nc_row, pm_row])
        await db.commit()

        # Recharger ids stables
        await db.refresh(nc_row)
        await db.refresh(pm_row)
        await db.refresh(lead)

    tok_admin = create_access_token(str(admin.id))
    tok_setter = create_access_token(str(setter.id))
    tok_closer = create_access_token(str(closer.id))
    tok_dual = create_access_token(str(dual.id))

    return {
        "admin": admin,
        "setter": setter,
        "closer": closer,
        "dual": dual,
        "lead_id": lead.id,
        "nc_id": nc_row.id,
        "pm_id": pm_row.id,
        "tok_admin": tok_admin,
        "tok_setter": tok_setter,
        "tok_closer": tok_closer,
        "tok_dual": tok_dual,
    }


@pytest.mark.asyncio
async def test_01_f2_delegate_pool(seeded_users: dict, client: AsyncClient):
    u = seeded_users
    pm_id = u["pm_id"]

    r = await client.post(
        f"/member/classement/{pm_id}/delegate-to-closing-pool",
        json={"delegation_notes": "recap test auto"},
        headers=_auth_headers(u["tok_setter"]),
    )
    assert r.status_code == 200
    row = r.json()
    assert row["filtre"] == "attente_closing"
    assert row["delegation_notes"] == "recap test auto"
    assert row.get("assigned_closer_id") in (None, 0)
    assert row.get("delegated_by_email_prefix") == "setter-verify"
    assert row.get("delegated_by_role") == "Setter"
    assert row.get("owner_email_prefix") == "setter-verify"
    assert row.get("owner_role") == "Setter"
    assert row.get("delegated_at")

    r = await client.get("/member/classement?filtre=attente_closing", headers=_auth_headers(u["tok_closer"]))
    assert r.status_code == 200
    assert any(x["id"] == pm_id for x in r.json()["items"])

    r = await client.get("/member/classement/counts", headers=_auth_headers(u["tok_closer"]))
    assert r.status_code == 200
    assert r.json()["attente_closing"] >= 1

    r = await client.post(f"/member/classement/{pm_id}/claim-closer", headers=_auth_headers(u["tok_closer"]))
    assert r.status_code == 200
    assert r.json()["assigned_closer_id"] == u["closer"].id

    r = await client.post(f"/member/classement/{pm_id}/release-closer", headers=_auth_headers(u["tok_closer"]))
    assert r.status_code == 200
    assert r.json()["assigned_closer_id"] is None

    # Pure closer : NC interdit
    r = await client.get("/member/classement?filtre=non_contacte", headers=_auth_headers(u["tok_closer"]))
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_02_f36_release_to_base(seeded_users: dict, client: AsyncClient):
    u = seeded_users
    nc_id = u["nc_id"]

    r = await client.post(f"/member/classement/{nc_id}/release-to-base", headers=_auth_headers(u["tok_setter"]))
    assert r.status_code == 200
    assert r.json() == {"ok": True}

    r = await client.get("/member/classement?filtre=non_contacte", headers=_auth_headers(u["tok_setter"]))
    assert r.status_code == 200
    ids = {row["id"] for row in r.json()["items"]}
    assert nc_id not in ids

    r = await client.post(
        f"/member/classement/{u['pm_id']}/release-to-base",
        headers=_auth_headers(u["tok_setter"]),
    )
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_03_f4_setter_closer_role_api(seeded_users: dict, client: AsyncClient):
    """F4 : auth/me + counts + listes ; PATCH rôle (admin / refus non-admin)."""
    u = seeded_users
    r = await client.get("/auth/me", headers=_auth_headers(u["tok_dual"]))
    assert r.status_code == 200
    assert r.json()["role"] == "setter_closer"

    r = await client.get("/member/classement/counts", headers=_auth_headers(u["tok_dual"]))
    assert r.status_code == 200
    body = r.json()
    assert "attente_closing" in body
    assert "non_contacte" in body

    r = await client.get("/member/classement?filtre=prometteur", headers=_auth_headers(u["tok_dual"]))
    assert r.status_code == 200
    r = await client.get("/member/classement?filtre=non_contacte", headers=_auth_headers(u["tok_dual"]))
    assert r.status_code == 200

    r = await client.patch(
        f"/admin/users/{u['closer'].id}/role",
        json={"role": "setter_closer"},
        headers=_auth_headers(u["tok_admin"]),
    )
    assert r.status_code == 200
    assert r.json()["role"] == "setter_closer"

    r = await client.patch(
        f"/admin/users/{u['setter'].id}/role",
        json={"role": "setter_closer"},
        headers=_auth_headers(u["tok_setter"]),
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_03b_integration_crm_company(seeded_users: dict, client: AsyncClient):
    u = seeded_users
    cid = u["closer"].id
    r = await client.patch(
        f"/admin/users/{cid}/integration-crm-company",
        json={"integration_crm_company_id": "cm_test_company_01"},
        headers=_auth_headers(u["tok_admin"]),
    )
    assert r.status_code == 200
    assert r.json()["integration_crm_company_id"] == "cm_test_company_01"

    r = await client.get("/auth/me", headers=_auth_headers(u["tok_closer"]))
    assert r.status_code == 200
    assert r.json().get("integration_crm_company_id") == "cm_test_company_01"

    r = await client.patch(
        f"/admin/users/{cid}/integration-crm-company",
        json={"integration_crm_company_id": None},
        headers=_auth_headers(u["tok_admin"]),
    )
    assert r.status_code == 200
    assert r.json()["integration_crm_company_id"] is None

    r = await client.post(
        "/admin/users",
        json={
            "email": "only-member-crm@test.local",
            "name": "Membre seul",
            "password": "verify-pass-12",
            "role": "member",
        },
        headers=_auth_headers(u["tok_admin"]),
    )
    assert r.status_code == 200
    mid = r.json()["id"]
    r = await client.patch(
        f"/admin/users/{mid}/integration-crm-company",
        json={"integration_crm_company_id": "cm_member_company_ok"},
        headers=_auth_headers(u["tok_admin"]),
    )
    assert r.status_code == 200
    assert r.json()["integration_crm_company_id"] == "cm_member_company_ok"

    r = await client.patch(
        f"/admin/users/{u['admin'].id}/integration-crm-company",
        json={"integration_crm_company_id": "cm_no_admin"},
        headers=_auth_headers(u["tok_admin"]),
    )
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_04_f7_sales_scripts(seeded_users: dict, client: AsyncClient):
    u = seeded_users

    r = await client.get("/sales-scripts", headers=_auth_headers(u["tok_setter"]))
    assert r.status_code == 200
    assert len(r.json()) == 24

    r = await client.get("/sales-scripts?sector=restaurant", headers=_auth_headers(u["tok_setter"]))
    assert len(r.json()) == 8

    r = await client.get("/sales-scripts?for_role=setter", headers=_auth_headers(u["tok_setter"]))
    assert len(r.json()) == 12

    r = await client.get("/admin/sales-scripts", headers=_auth_headers(u["tok_admin"]))
    assert r.status_code == 200
    assert len(r.json()) == 24

    r = await client.get("/admin/sales-scripts", headers=_auth_headers(u["tok_setter"]))
    assert r.status_code == 403

    # PATCH classement script_used_id
    from sqlalchemy import select
    from db.models.sales_script import SalesScript
    from db.session import AsyncSessionLocal

    async with AsyncSessionLocal() as db:
        sid = (
            await db.execute(
                select(SalesScript.id).where(SalesScript.sector == "restaurant", SalesScript.is_active.is_(True)).limit(1)
            )
        ).scalar_one()

    r = await client.patch(
        f"/member/classement/{u['pm_id']}",
        json={"script_used_id": sid},
        headers=_auth_headers(u["tok_setter"]),
    )
    assert r.status_code == 200
    assert r.json()["script_used_id"] == sid
    assert r.json().get("script_used_label")

    r = await client.get("/admin/sales-scripts/analytics", headers=_auth_headers(u["tok_admin"]))
    assert r.status_code == 200
    analytics = r.json()
    assert len(analytics) == 24
    row_sid = next((x for x in analytics if x["script_id"] == sid), None)
    assert row_sid is not None
    assert row_sid["total"] >= 1

    r = await client.get("/admin/sales-scripts/analytics", headers=_auth_headers(u["tok_setter"]))
    assert r.status_code == 403

    r = await client.patch(
        f"/member/classement/{u['pm_id']}",
        json={"script_used_id": None},
        headers=_auth_headers(u["tok_setter"]),
    )
    assert r.status_code == 200
    assert r.json()["script_used_id"] is None

    r = await client.get("/admin/sales-scripts/analytics", headers=_auth_headers(u["tok_admin"]))
    assert r.status_code == 200
    row_sid_after = next((x for x in r.json() if x["script_id"] == sid), None)
    assert row_sid_after is not None
    assert row_sid_after["total"] == 0

    from sqlalchemy import func, select
    from db.models.member_classement import MemberClassementActivityLog
    from db.session import AsyncSessionLocal

    async with AsyncSessionLocal() as db:
        n_script_logs = (
            await db.execute(
                select(func.count())
                .select_from(MemberClassementActivityLog)
                .where(
                    MemberClassementActivityLog.classification_id == u["pm_id"],
                    MemberClassementActivityLog.action == "script_used",
                )
            )
        ).scalar_one()
    assert int(n_script_logs) == 2


@pytest.mark.asyncio
async def test_06_closer_sets_script_on_unclaimed_pool(seeded_users: dict, client: AsyncClient):
    """Closer sur fiche pool non réservée : PATCH script_used_id uniquement (pas 404)."""
    u = seeded_users
    from sqlalchemy import select
    from db.models.sales_script import SalesScript
    from db.session import AsyncSessionLocal

    async with AsyncSessionLocal() as db:
        sid = (
            await db.execute(
                select(SalesScript.id).where(SalesScript.sector == "restaurant", SalesScript.is_active.is_(True)).limit(1)
            )
        ).scalar_one()

    r = await client.patch(
        f"/member/classement/{u['pm_id']}",
        json={"script_used_id": sid},
        headers=_auth_headers(u["tok_closer"]),
    )
    assert r.status_code == 200
    assert r.json()["script_used_id"] == sid

    r = await client.patch(
        f"/member/classement/{u['pm_id']}",
        json={"script_used_id": None, "notes": "hack"},
        headers=_auth_headers(u["tok_closer"]),
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_05_seed_and_schema(seeded_users: dict, client: AsyncClient):
    """M.1–M.2 : scripts seed + colonnes (PRAGMA SQLite)."""
    from sqlalchemy import func, select, text
    from db.models.sales_script import SalesScript
    from db.session import AsyncSessionLocal, engine

    async with engine.connect() as conn:

        def _cols(sync_conn):
            r = sync_conn.execute(text("PRAGMA table_info(member_lead_classifications)"))
            return [row[1] for row in r.fetchall()]

        col_names = await conn.run_sync(_cols)
    assert "delegation_notes" in col_names
    assert "script_used_id" in col_names
    assert "delegated_by_user_id" in col_names
    assert "delegated_at" in col_names

    async with AsyncSessionLocal() as db:
        n = await db.scalar(select(func.count()).select_from(SalesScript))
        assert n == 24

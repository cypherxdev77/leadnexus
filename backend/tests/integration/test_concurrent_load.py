"""
Charge concurrente **lecture seule** sur l’API (ASGI, pas de serveur réseau).

Simule une centaine d’utilisateurs avec rafales parallèles (plusieurs endpoints GET
par « vague ») : auth, dashboard membre, compteurs classement, liste classement paginée —
tout passe par SQLAlchemy (SQLite en test) en **SELECT** uniquement.

Durées : augmenter le timeout CI si besoin (`client` timeout=180).
"""
from __future__ import annotations

import asyncio
import hashlib
import os
import tempfile

import httpx
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

_fd, _LOAD_DB_PATH = tempfile.mkstemp(suffix=".db")
os.close(_fd)
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{_LOAD_DB_PATH}"

from app.config import get_settings  # noqa: E402

get_settings.cache_clear()

pytestmark = [pytest.mark.integration]

# Centaine d’utilisateurs en parallèle (ajuster pour CI plus lente si besoin)
LOAD_USER_COUNT = 100
# Par utilisateur « setter-like » : une fiche classement pour que les SELECT classement aient du volume
READ_SEED_CLASSIFICATIONS = True


def _auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture(scope="module")
async def client() -> AsyncClient:
    from app.main import app

    transport = ASGITransport(app=app)
    limits = httpx.Limits(max_connections=512, max_keepalive_connections=256)
    async with AsyncClient(
        transport=transport,
        base_url="http://test",
        timeout=180.0,
        limits=limits,
    ) as ac:
        yield ac


@pytest_asyncio.fixture(scope="module")
async def bench_tokens() -> list[str]:
    """N utilisateurs (setter / closer / setter_closer) + JWT ; optionnellement fiches classement (lecture DB)."""
    from app.auth import create_access_token, hash_password
    from db.models.lead import Lead
    from db.models.member_classement import MemberLeadClassification
    from db.models.user import User
    from db.session import AsyncSessionLocal, init_db

    await init_db()
    tokens: list[str] = []
    role_cycle = ("setter", "closer", "setter_closer")
    users: list[User] = []
    async with AsyncSessionLocal() as db:
        pw = hash_password("load-pass-12")
        for i in range(LOAD_USER_COUNT):
            role = role_cycle[i % 3]
            u = User(
                email=f"load-user-{i}@test.local",
                name=f"Load {i}",
                password_hash=pw,
                role=role,
            )
            db.add(u)
            users.append(u)
        await db.flush()

        leads: list[Lead] = []
        if READ_SEED_CLASSIFICATIONS:
            for j in range(min(LOAD_USER_COUNT, 80)):
                url = f"https://load-seed-{j}.test"
                h = hashlib.sha256(url.encode()).hexdigest()
                leads.append(Lead(url=url, url_hash=h, company_name=f"Seed {j}", status="nc"))
            if leads:
                db.add_all(leads)
                await db.flush()

        rows: list[MemberLeadClassification] = []
        if READ_SEED_CLASSIFICATIONS and leads:
            li = 0
            for u in users:
                if u.role not in ("setter", "setter_closer"):
                    continue
                lead = leads[li % len(leads)]
                li += 1
                rows.append(
                    MemberLeadClassification(
                        user_id=u.id,
                        source_lead_id=lead.id,
                        filtre="non_contacte",
                        company_name=f"NC seed {u.id}",
                        url="",
                        primary_phone="",
                        sector="restauration",
                        notes="notes seed charge lecture",
                    )
                )
            db.add_all(rows)

        await db.flush()
        for u in users:
            tokens.append(create_access_token(str(u.id)))
        await db.commit()
    return tokens


@pytest.mark.asyncio
async def test_concurrent_read_dashboard_100_parallel(bench_tokens: list[str], client: AsyncClient) -> None:
    """100 GET /member/dashboard en parallèle (1 connexion logique par user)."""
    assert len(bench_tokens) >= 100
    tasks = [client.get("/member/dashboard", headers=_auth_headers(t)) for t in bench_tokens[:100]]
    results = await asyncio.gather(*tasks)
    assert all(r.status_code == 200 for r in results), [r.status_code for r in results if r.status_code != 200]


@pytest.mark.asyncio
async def test_concurrent_read_classement_list_100_parallel(bench_tokens: list[str], client: AsyncClient) -> None:
    """100 GET /member/classement (pagination) en parallèle — mélange de rôles, tout en lecture."""
    tasks = [
        client.get("/member/classement?page=1&size=50", headers=_auth_headers(t)) for t in bench_tokens[:100]
    ]
    results = await asyncio.gather(*tasks)
    assert all(r.status_code == 200 for r in results)
    for r in results:
        body = r.json()
        assert "items" in body and "total" in body and "pages" in body


@pytest.mark.asyncio
async def test_concurrent_read_counts_100_parallel(bench_tokens: list[str], client: AsyncClient) -> None:
    """100 GET /member/classement/counts en parallèle."""
    tasks = [client.get("/member/classement/counts", headers=_auth_headers(t)) for t in bench_tokens[:100]]
    results = await asyncio.gather(*tasks)
    assert all(r.status_code == 200 for r in results)


@pytest.mark.asyncio
async def test_concurrent_read_auth_me_100_parallel(bench_tokens: list[str], client: AsyncClient) -> None:
    """100 GET /auth/me en parallèle (session JWT + lecture user)."""
    tasks = [client.get("/auth/me", headers=_auth_headers(t)) for t in bench_tokens[:100]]
    results = await asyncio.gather(*tasks)
    assert all(r.status_code == 200 for r in results)


@pytest.mark.asyncio
async def test_concurrent_read_storm_400_parallel(bench_tokens: list[str], client: AsyncClient) -> None:
    """
    Rafale « équivalent plusieurs appels système » : 100 utilisateurs × 4 endpoints GET
    lancés en une seule vague (400 requêtes concurrentes, lecture seule / DB read).
    """
    assert len(bench_tokens) >= 100
    selected = bench_tokens[:100]
    tasks: list = []
    for t in selected:
        h = _auth_headers(t)
        tasks.append(client.get("/member/dashboard", headers=h))
        tasks.append(client.get("/member/classement/counts", headers=h))
        tasks.append(client.get("/member/classement?page=1&size=50", headers=h))
        tasks.append(client.get("/auth/me", headers=h))
    assert len(tasks) == 400
    results = await asyncio.gather(*tasks)
    assert all(r.status_code == 200 for r in results), [r.status_code for r in results if r.status_code != 200]

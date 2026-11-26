"""Webhook CrmNexus → LeadNexus (secret + loopback)."""
from __future__ import annotations

import os
import tempfile

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

_fd, _WH_DB = tempfile.mkstemp(suffix=".db")
os.close(_fd)
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{_WH_DB}"

from app.config import get_settings  # noqa: E402

get_settings.cache_clear()

pytestmark = [pytest.mark.integration]

SECRET = "whsec_test_secret_16min!!"


@pytest_asyncio.fixture
async def wh_client(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("LEADNEXUS_WEBHOOK_SECRET", SECRET)
    monkeypatch.setenv("LEADNEXUS_WEBHOOK_REQUIRE_LOOPBACK", "false")
    get_settings.cache_clear()
    from app.main import app

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test", timeout=30.0) as ac:
        yield ac
    get_settings.cache_clear()


@pytest.mark.asyncio
async def test_webhook_404_when_secret_not_configured(monkeypatch: pytest.MonkeyPatch):
    """Sans secret configuré (ou < 16 car.), la route répond 404 (discrétion)."""
    monkeypatch.setenv("LEADNEXUS_WEBHOOK_SECRET", "")
    monkeypatch.setenv("LEADNEXUS_WEBHOOK_REQUIRE_LOOPBACK", "false")
    get_settings.cache_clear()
    from app.main import app

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test", timeout=30.0) as ac:
        r = await ac.post("/webhooks/crm-nexus", headers={"X-Webhook-Secret": "x" * 20}, json={})
    assert r.status_code == 404


@pytest.mark.asyncio
async def test_webhook_403_wrong_secret(wh_client: AsyncClient):
    r = await wh_client.post("/webhooks/crm-nexus", headers={"X-Webhook-Secret": "wrong-secret-16chars"}, json={})
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_webhook_ok_bearer(wh_client: AsyncClient):
    r = await wh_client.post(
        "/webhooks/crm-nexus",
        headers={"Authorization": f"Bearer {SECRET}"},
        json={"event": "invoice.updated", "companyId": "c1", "invoiceId": "i1"},
    )
    assert r.status_code == 200
    assert r.json().get("ok") is True


@pytest.mark.asyncio
async def test_webhook_ok_body_defaults(wh_client: AsyncClient):
    r = await wh_client.post("/webhooks/crm-nexus", headers={"X-Webhook-Secret": SECRET})
    assert r.status_code == 200

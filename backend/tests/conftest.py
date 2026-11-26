"""
Module: tests/conftest
Description: Fixtures pytest partagées (DB de test en mémoire, client HTTP async).
"""
import logging
import os

import pytest
import pytest_asyncio


@pytest.fixture(scope="session", autouse=True)
def _configure_test_logging() -> None:
    """Niveau INFO pour leadsqg.* en tests (utile avec pytest -s)."""
    logging.getLogger("leadsqg").setLevel(logging.INFO)
    if os.environ.get("PYTEST_VERBOSE_LOGS", "").strip() in ("1", "true", "yes"):
        logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from db.base import Base
import db.models  # noqa: F401


TEST_DB_URL = "sqlite+aiosqlite:///:memory:"


@pytest_asyncio.fixture
async def db_session():
    engine = create_async_engine(TEST_DB_URL, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with factory() as session:
        yield session
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()

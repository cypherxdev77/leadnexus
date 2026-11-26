"""
Module: main
Description: Point d'entrée FastAPI. App, middlewares CORS, routers, lifecycle.
             Port 8000, CORS depuis :26000. Init DB au démarrage, arrêt pipeline au shutdown.
"""
import logging
from pathlib import Path
from contextlib import asynccontextmanager
from collections.abc import AsyncGenerator
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.config import get_settings
from db.session import init_db

_BACKEND_ROOT = Path(__file__).resolve().parent.parent
_STATIC_DIR = _BACKEND_ROOT / "static"
_STATIC_DIR.mkdir(parents=True, exist_ok=True)
(_STATIC_DIR / "avatars").mkdir(exist_ok=True)

settings = get_settings()
logging.basicConfig(level=settings.log_level.upper())
logger = logging.getLogger("leadsqg")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    from app.api.websocket import setup_ws_log_handler
    setup_ws_log_handler()
    logger.info("LeadNexus backend starting...")
    await init_db()
    logger.info("Database ready.")
    yield
    from services.pipeline_service import stop_pipeline
    await stop_pipeline()
    logger.info("LeadNexus backend shutdown complete.")


app = FastAPI(
    title="LeadNexus API",
    description="Dashboard de gestion des leads — scraping, analyse, campagnes email.",
    version="0.1.0",
    lifespan=lifespan,
    redirect_slashes=False,
)

_ALLOWED_ORIGINS = [
    "https://leadnexus.fr",
    "https://www.leadnexus.fr",
    # Dev local uniquement
    "http://localhost:26000",
    "http://127.0.0.1:26000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "Accept"],
    max_age=600,
)

from app.api.admin import router as admin_router
from app.api.auth import router as auth_router
from app.api.leads import router as leads_router
from app.api.tags import router as tags_router
from app.api.categories import router as categories_router
from app.api.campaigns import router as campaigns_router
from app.api.pipeline import router as pipeline_router
from app.api.websocket import router as ws_router
from app.api.ai_agent import router as ai_agent_router
from app.api.tasks import router as tasks_router
from app.api.member_classement import router as member_classement_router
from app.api.member_dashboard import router as member_dashboard_router
from app.api.member_agenda import router as member_agenda_router
from app.api.admin_member_classement import router as admin_member_classement_router
from app.api.admin_member_workspace import router as admin_member_workspace_router
from app.api.sales_scripts import admin_router as sales_scripts_admin_router, router as sales_scripts_router
from app.api.crm_nexus_webhook import router as crm_nexus_webhook_router

app.include_router(admin_router)
app.include_router(member_dashboard_router)
app.include_router(member_agenda_router)
app.include_router(member_classement_router)
app.include_router(admin_member_classement_router)
app.include_router(admin_member_workspace_router)
app.include_router(auth_router)
app.include_router(leads_router)
app.include_router(tags_router)
app.include_router(categories_router)
app.include_router(campaigns_router)
app.include_router(pipeline_router)
app.include_router(ws_router)
app.include_router(ai_agent_router)
app.include_router(tasks_router)
app.include_router(sales_scripts_router)
app.include_router(sales_scripts_admin_router)
app.include_router(crm_nexus_webhook_router)

app.mount("/static", StaticFiles(directory=str(_STATIC_DIR)), "static")


@app.get("/health", tags=["health"])
async def health_check() -> dict[str, str]:
    return {"status": "ok", "version": "0.1.0"}

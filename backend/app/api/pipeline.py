"""
Module: app/api/pipeline
Description: Endpoints REST pour le contrôle du pipeline de scraping.
"""
from __future__ import annotations
import logging
import math
from fastapi import APIRouter, HTTPException, Query

logger = logging.getLogger("leadsqg.pipeline")
from sqlalchemy import select
from app.dependencies import DBSession
from app.schemas.job import JobCreate, JobResponse, PipelineStatus, JobListResponse, DiscoveryStats
from services.pipeline_service import (
    start_pipeline, stop_pipeline, get_pipeline_status, get_scheduler,
)
from db.repositories.job_repo import get_jobs

router = APIRouter(prefix="/pipeline", tags=["pipeline"])


@router.get("/status", response_model=PipelineStatus)
async def pipeline_status():
    status = await get_pipeline_status()
    discovery_raw = status.pop("discovery", {})
    return PipelineStatus(
        **status,
        discovery=DiscoveryStats(**discovery_raw) if discovery_raw else DiscoveryStats(),
    )


@router.post("/start")
async def start():
    try:
        await start_pipeline()
    except Exception as e:
        logger.exception("Erreur au démarrage du pipeline : %s", e)
        raise HTTPException(status_code=500, detail=f"Impossible de démarrer le pipeline : {e}") from e
    return {"message": "Pipeline started"}


@router.post("/stop")
async def stop():
    try:
        await stop_pipeline()
    except Exception as e:
        logger.exception("Erreur à l'arrêt du pipeline : %s", e)
        raise HTTPException(status_code=500, detail=f"Impossible d'arrêter le pipeline : {e}") from e
    return {"message": "Pipeline stopped"}


@router.post("/enqueue")
async def enqueue(data: JobCreate, db: DBSession):
    scheduler = await get_scheduler()
    if not scheduler:
        raise HTTPException(status_code=400, detail="Pipeline not running. Start it first.")
    count = await scheduler.enqueue(data.urls, data.source)
    return {"enqueued": count}


@router.get("/jobs", response_model=JobListResponse)
async def list_jobs(
    db: DBSession,
    status: str | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(50, ge=1, le=200),
):
    jobs, total = await get_jobs(db, status, page, size)
    pages = math.ceil(total / size) if total > 0 else 1
    return JobListResponse(
        items=[JobResponse.model_validate(j) for j in jobs],
        total=total, page=page, pages=pages,
    )


@router.post("/jobs/{job_id}/retry", status_code=204)
async def retry_job(job_id: int, db: DBSession):
    from db.models.scrape_job import ScrapeJob
    result = await db.execute(select(ScrapeJob).where(ScrapeJob.id == job_id))
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    scheduler = await get_scheduler()
    if scheduler:
        await scheduler.enqueue([job.url], job.source or "retry")

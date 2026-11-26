"""
Module: app/schemas/job
Description: Schémas Pydantic pour les jobs de scraping et le statut du pipeline.
"""
from __future__ import annotations
from datetime import datetime
from pydantic import BaseModel, Field


class JobCreate(BaseModel):
    urls: list[str] = Field(..., min_length=1)
    source: str = "api"


class JobResponse(BaseModel):
    id: int
    url: str
    status: str
    attempts: int
    error_type: str | None
    error_message: str | None
    created_at: datetime
    started_at: datetime | None
    completed_at: datetime | None
    lead_id: int | None
    source: str | None
    model_config = {"from_attributes": True}


class DiscoveryStats(BaseModel):
    queries_total: int = 0
    queries_done: int = 0
    discovered: int = 0
    enqueued: int = 0


class PipelineStatus(BaseModel):
    is_running: bool
    queue_size: int
    workers_active: int
    jobs_done_today: int
    jobs_failed_today: int
    discovery: DiscoveryStats = DiscoveryStats()


class JobListResponse(BaseModel):
    items: list[JobResponse]
    total: int
    page: int
    pages: int

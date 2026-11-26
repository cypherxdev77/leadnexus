"""
Module: app/schemas/lead
Description: Schémas Pydantic pour l'API leads — création, mise à jour, filtres, réponses.
"""
from __future__ import annotations
from datetime import datetime
from pydantic import BaseModel, Field, field_validator

from services.lead_pipeline import PIPELINE_STATUSES, normalize_pipeline_status


class TagResponse(BaseModel):
    id: int
    name: str
    slug: str
    color: str
    is_auto: bool
    model_config = {"from_attributes": True}


class CategoryBrief(BaseModel):
    id: int
    name: str
    slug: str
    color: str
    model_config = {"from_attributes": True}


class LeadCreate(BaseModel):
    url: str = Field(..., min_length=1, max_length=2048)
    company_name: str | None = Field(None, max_length=500)
    primary_email: str | None = Field(None, max_length=320)
    primary_phone: str | None = Field(None, max_length=50)
    address: str | None = None
    notes: str | None = None
    category_id: int | None = None
    sector: str | None = None


class LeadUpdate(BaseModel):
    company_name: str | None = None
    primary_email: str | None = None
    primary_phone: str | None = None
    address: str | None = None
    notes: str | None = None
    status: str | None = None
    category_id: int | None = None
    quality_score: float | None = None
    is_favorite: bool | None = None
    # Note associée au changement de statut (journal / fiche membre).
    transition_note: str | None = None

    @field_validator("status")
    @classmethod
    def validate_pipeline_status(cls, v: str | None) -> str | None:
        if v is None:
            return None
        if v not in PIPELINE_STATUSES:
            allowed = ", ".join(sorted(PIPELINE_STATUSES))
            raise ValueError(f"Statut invalide. Valeurs autorisées : {allowed}.")
        return v


class LeadResponse(BaseModel):
    id: int
    url: str
    final_url: str | None
    company_name: str | None
    primary_email: str | None
    primary_phone: str | None
    emails: list[str]
    phones: list[str]
    address: str | None
    country: str | None
    sector: str | None
    social_links: dict[str, str]
    detected_tech: list[str]
    meta_description: str | None
    quality_score: float
    status: str

    @field_validator("status", mode="before")
    @classmethod
    def _normalize_status_display(cls, v: object) -> object:
        if isinstance(v, str):
            return normalize_pipeline_status(v)
        return v
    is_manual: bool
    is_favorite: bool
    source: str | None = None
    notes: str | None
    scraped_at: datetime | None
    created_at: datetime
    tags: list[TagResponse] = []
    category: CategoryBrief | None = None
    model_config = {"from_attributes": True}


class LeadListResponse(BaseModel):
    items: list[LeadResponse]
    total: int
    page: int
    pages: int


class LeadStatsResponse(BaseModel):
    total: int
    avg_score: float
    with_email: int
    contact_rate: float


class LeadStatusEventResponse(BaseModel):
    id: int
    lead_id: int
    from_status: str | None
    to_status: str
    note: str | None
    created_at: datetime
    user_name: str | None


class LeadAppointmentCreate(BaseModel):
    scheduled_at: datetime
    duration_minutes: int = Field(30, ge=5, le=480)
    notes: str | None = None
    meeting_link: str | None = Field(None, max_length=2000)
    status: str = Field("pending", description="pending, confirmed, done, cancelled, no_show")
    set_lead_status_rdv: bool = True


class LeadAppointmentPatch(BaseModel):
    scheduled_at: datetime | None = None
    duration_minutes: int | None = Field(None, ge=5, le=480)
    notes: str | None = None
    meeting_link: str | None = Field(None, max_length=2000)
    status: str | None = None


class LeadAppointmentResponse(BaseModel):
    id: int
    lead_id: int
    user_id: int | None
    scheduled_at: datetime
    duration_minutes: int
    notes: str | None
    meeting_link: str | None
    status: str
    created_at: datetime
    updated_at: datetime
    lead_company_name: str | None = None

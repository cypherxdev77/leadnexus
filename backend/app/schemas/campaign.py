"""
Module: app/schemas/campaign
Description: Schémas Pydantic pour les campagnes email et les envois.
"""
from __future__ import annotations
from datetime import datetime
from pydantic import BaseModel, Field


class CampaignCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=500)
    subject: str = Field(default="", max_length=1000)
    body_template: str = Field(default="")
    mode: str = Field(default="template")   # "template" | "ai" | "selection"
    lead_ids: list[int] = Field(default_factory=list)   # sélection manuelle
    filter_query: dict = Field(default_factory=dict)
    scheduled_at: datetime | None = None


class CampaignUpdate(BaseModel):
    name: str | None = None
    subject: str | None = None
    body_template: str | None = None
    filter_query: dict | None = None
    scheduled_at: datetime | None = None
    status: str | None = None


class CampaignResponse(BaseModel):
    id: int
    name: str
    subject: str
    body_template: str
    mode: str = "template"
    status: str
    filter_query: dict
    total_recipients: int
    sent_count: int
    error_count: int
    scheduled_at: datetime | None
    started_at: datetime | None
    completed_at: datetime | None
    created_at: datetime
    model_config = {"from_attributes": True}


class SendResponse(BaseModel):
    id: int
    campaign_id: int
    lead_id: int | None
    email_address: str
    status: str
    sent_at: datetime | None
    error_message: str | None
    sent_subject: str | None = None
    sent_body: str | None = None
    model_config = {"from_attributes": True}

"""
Module: app/schemas/tag
Description: Schémas Pydantic pour l'API tags.
"""
from __future__ import annotations
from datetime import datetime
from pydantic import BaseModel, Field


class TagCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    color: str = Field(default="#6366f1", pattern=r"^#[0-9A-Fa-f]{6}$")
    description: str | None = None


class TagUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=200)
    color: str | None = Field(None, pattern=r"^#[0-9A-Fa-f]{6}$")
    description: str | None = None


class TagWithCount(BaseModel):
    id: int
    name: str
    slug: str
    color: str
    description: str | None
    is_auto: bool
    lead_count: int
    created_at: datetime
    model_config = {"from_attributes": True}

"""
Module: app/schemas/category
Description: Schémas Pydantic pour l'API catégories avec support arborescence récursive.
"""
from __future__ import annotations
from datetime import datetime
from pydantic import BaseModel, Field


class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=300)
    parent_id: int | None = None
    description: str | None = None
    color: str = Field(default="#10b981", pattern=r"^#[0-9A-Fa-f]{6}$")
    icon: str | None = None
    order_index: int = 0


class CategoryUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=300)
    parent_id: int | None = None
    description: str | None = None
    color: str | None = None
    icon: str | None = None
    order_index: int | None = None


class CategoryResponse(BaseModel):
    id: int
    name: str
    slug: str
    parent_id: int | None
    description: str | None
    color: str
    icon: str | None
    order_index: int
    children: list[CategoryResponse] = []
    lead_count: int = 0
    created_at: datetime
    model_config = {"from_attributes": True}


class CategoryFlat(BaseModel):
    id: int
    name: str
    slug: str
    parent_id: int | None
    color: str
    icon: str | None
    depth: int = 0
    model_config = {"from_attributes": True}


CategoryResponse.model_rebuild()

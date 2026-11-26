"""
Module: app/api/tags
Description: Endpoints REST CRUD pour les tags.
"""
from __future__ import annotations
from fastapi import APIRouter, HTTPException
from sqlalchemy.exc import IntegrityError
from app.dependencies import DBSession
from app.schemas.tag import TagCreate, TagUpdate, TagWithCount
from db.repositories.tag_repo import (
    create_tag, get_tag, get_tag_with_lead_count, update_tag, delete_tag,
    TagCreate as DBTagCreate, TagUpdate as DBTagUpdate,
)

router = APIRouter(prefix="/tags", tags=["tags"])


@router.get("", response_model=list[TagWithCount])
async def list_tags(db: DBSession):
    rows = await get_tag_with_lead_count(db)
    return [TagWithCount(
        id=r["tag"].id, name=r["tag"].name, slug=r["tag"].slug,
        color=r["tag"].color, description=r["tag"].description,
        is_auto=r["tag"].is_auto, lead_count=r["lead_count"],
        created_at=r["tag"].created_at,
    ) for r in rows]


@router.post("", response_model=TagWithCount, status_code=201)
async def create_new_tag(data: TagCreate, db: DBSession):
    try:
        tag = await create_tag(db, DBTagCreate(name=data.name, color=data.color, description=data.description))
    except IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="Un tag avec ce nom (ou le même identifiant interne) existe déjà.",
        ) from None
    return TagWithCount(
        id=tag.id, name=tag.name, slug=tag.slug, color=tag.color,
        description=tag.description, is_auto=tag.is_auto,
        lead_count=0, created_at=tag.created_at,
    )


@router.patch("/{tag_id}", response_model=TagWithCount)
async def update_existing_tag(tag_id: int, data: TagUpdate, db: DBSession):
    try:
        tag = await update_tag(db, tag_id, DBTagUpdate(name=data.name, color=data.color, description=data.description))
    except IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="Ce nom est déjà utilisé par un autre tag (contrainte d’unicité).",
        ) from None
    if not tag:
        raise HTTPException(status_code=404, detail="Tag not found")
    return TagWithCount(
        id=tag.id, name=tag.name, slug=tag.slug, color=tag.color,
        description=tag.description, is_auto=tag.is_auto,
        lead_count=0, created_at=tag.created_at,
    )


@router.delete("/{tag_id}", status_code=204)
async def delete_existing_tag(tag_id: int, db: DBSession):
    try:
        ok = await delete_tag(db, tag_id)
    except IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="Impossible de supprimer ce tag (il est encore lié à des données).",
        ) from None
    if not ok:
        raise HTTPException(status_code=404, detail="Tag not found")

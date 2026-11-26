"""
Module: db/repositories/tag_repo
Description: CRUD async pour les tags.
"""
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from db.models.tag import Tag
from db.models.lead import LeadTag
from db.base import utcnow
from dataclasses import dataclass


@dataclass
class TagCreate:
    name: str
    color: str = "#6366f1"
    description: str | None = None


@dataclass
class TagUpdate:
    name: str | None = None
    color: str | None = None
    description: str | None = None


async def create_tag(db: AsyncSession, data: TagCreate) -> Tag:
    tag = Tag(name=data.name, slug=Tag.to_slug(data.name), color=data.color, description=data.description)
    db.add(tag)
    await db.flush()
    return tag


async def get_tag(db: AsyncSession, tag_id: int) -> Tag | None:
    return await db.get(Tag, tag_id)


async def get_tag_by_slug(db: AsyncSession, slug: str) -> Tag | None:
    result = await db.execute(select(Tag).where(Tag.slug == slug))
    return result.scalar_one_or_none()


async def get_tags(db: AsyncSession, skip: int = 0, limit: int = 200) -> list[Tag]:
    result = await db.execute(select(Tag).offset(skip).limit(limit).order_by(Tag.name))
    return list(result.scalars().all())


async def get_tag_with_lead_count(db: AsyncSession) -> list[dict]:
    result = await db.execute(
        select(Tag, func.count(LeadTag.lead_id).label("lead_count"))
        .outerjoin(LeadTag, Tag.id == LeadTag.tag_id)
        .group_by(Tag.id)
        .order_by(Tag.name)
    )
    return [{"tag": row.Tag, "lead_count": row.lead_count} for row in result]


async def update_tag(db: AsyncSession, tag_id: int, data: TagUpdate) -> Tag | None:
    tag = await db.get(Tag, tag_id)
    if not tag:
        return None
    if data.name is not None:
        tag.name = data.name
        tag.slug = Tag.to_slug(data.name)
    if data.color is not None:
        tag.color = data.color
    if data.description is not None:
        tag.description = data.description
    tag.updated_at = utcnow()
    await db.flush()
    return tag


async def delete_tag(db: AsyncSession, tag_id: int) -> bool:
    tag = await db.get(Tag, tag_id)
    if not tag:
        return False
    await db.delete(tag)
    await db.flush()
    return True

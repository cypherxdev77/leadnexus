"""
Module: db/repositories/category_repo
Description: CRUD async pour les catégories avec support d'arborescence.
             Supporte le déplacement d'une catégorie dans l'arbre.
"""
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from db.models.category import Category
from db.models.lead import Lead
from db.base import utcnow
from dataclasses import dataclass


@dataclass
class CategoryCreate:
    name: str
    parent_id: int | None = None
    description: str | None = None
    color: str = "#10b981"
    icon: str | None = None
    order_index: int = 0


@dataclass
class CategoryUpdate:
    name: str | None = None
    parent_id: int | None = None
    description: str | None = None
    color: str | None = None
    icon: str | None = None
    order_index: int | None = None


async def create_category(db: AsyncSession, data: CategoryCreate) -> Category:
    slug = Category.to_slug(data.name)
    cat = Category(
        name=data.name, slug=slug, parent_id=data.parent_id,
        description=data.description, color=data.color,
        icon=data.icon, order_index=data.order_index,
    )
    db.add(cat)
    await db.flush()
    return cat


async def get_category(db: AsyncSession, cat_id: int) -> Category | None:
    result = await db.execute(
        select(Category).options(selectinload(Category.children)).where(Category.id == cat_id)
    )
    return result.scalar_one_or_none()


async def get_lead_counts(db: AsyncSession) -> dict[int, int]:
    """Retourne un dict {category_id: lead_count} pour toutes les catégories."""
    result = await db.execute(
        select(Lead.category_id, func.count(Lead.id))
        .where(Lead.category_id.isnot(None))
        .group_by(Lead.category_id)
    )
    return {row[0]: row[1] for row in result.all()}


def _attach_counts(cats: list[Category], counts: dict[int, int]) -> None:
    """Attache lead_count à chaque nœud (somme récursive incluant les enfants)."""
    for cat in cats:
        if cat.children:
            _attach_counts(cat.children, counts)
        # own count + sum of children
        own = counts.get(cat.id, 0)
        children_total = sum(getattr(c, "lead_count", 0) for c in cat.children)
        cat.lead_count = own + children_total  # type: ignore[attr-defined]


async def get_categories_tree(db: AsyncSession) -> list[Category]:
    """Retourne uniquement les catégories racines avec leurs enfants chargés en eager."""
    result = await db.execute(
        select(Category)
        .options(
            selectinload(Category.children)
            .selectinload(Category.children)
            .selectinload(Category.children)
        )
        .where(Category.parent_id.is_(None))
        .order_by(Category.order_index, Category.name)
    )
    cats = list(result.scalars().all())
    counts = await get_lead_counts(db)
    _attach_counts(cats, counts)
    return cats


async def get_categories_flat(db: AsyncSession) -> list[dict]:
    """Retourne la liste aplatie de toutes les catégories avec leur profondeur."""
    tree = await get_categories_tree(db)
    result: list[dict] = []

    def _flatten(cats: list[Category], depth: int) -> None:
        for cat in sorted(cats, key=lambda c: (c.order_index, c.name)):
            result.append({
                "id": cat.id,
                "name": cat.name,
                "slug": cat.slug,
                "parent_id": cat.parent_id,
                "color": cat.color,
                "icon": cat.icon,
                "depth": depth,
                "lead_count": getattr(cat, "lead_count", 0),
            })
            if cat.children:
                _flatten(cat.children, depth + 1)

    _flatten(tree, 0)
    return result


async def update_category(db: AsyncSession, cat_id: int, data: CategoryUpdate) -> Category | None:
    cat = await db.get(Category, cat_id)
    if not cat:
        return None
    if data.name is not None:
        cat.name = data.name
        cat.slug = Category.to_slug(data.name)
    if data.parent_id is not None:
        cat.parent_id = data.parent_id
    if data.description is not None:
        cat.description = data.description
    if data.color is not None:
        cat.color = data.color
    if data.icon is not None:
        cat.icon = data.icon
    if data.order_index is not None:
        cat.order_index = data.order_index
    cat.updated_at = utcnow()
    await db.flush()
    return cat


async def delete_category(db: AsyncSession, cat_id: int) -> bool:
    cat = await db.get(Category, cat_id)
    if not cat:
        return False
    await db.delete(cat)
    return True


async def move_category(db: AsyncSession, cat_id: int, new_parent_id: int | None) -> Category | None:
    cat = await db.get(Category, cat_id)
    if not cat:
        return None
    cat.parent_id = new_parent_id
    cat.updated_at = utcnow()
    await db.flush()
    return cat

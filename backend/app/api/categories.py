"""
Module: app/api/categories
Description: Endpoints REST pour la gestion de l'arborescence des catégories.
             Supporte le déplacement (parent_id) et l'arborescence récursive.
"""
from __future__ import annotations
from fastapi import APIRouter, HTTPException
from app.dependencies import DBSession
from app.schemas.category import CategoryCreate, CategoryUpdate, CategoryResponse, CategoryFlat
from db.repositories.category_repo import (
    create_category, get_category, get_categories_tree, get_categories_flat,
    update_category, delete_category, move_category,
    CategoryCreate as DBCatCreate, CategoryUpdate as DBCatUpdate,
)

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("", response_model=list[CategoryResponse])
async def get_tree(db: DBSession):
    cats = await get_categories_tree(db)
    return [CategoryResponse.model_validate(c) for c in cats]


@router.get("/flat", response_model=list[CategoryFlat])
async def get_flat(db: DBSession):
    """Liste aplatie ordonnée avec profondeur — utile pour les <select> hiérarchiques."""
    flat = await get_categories_flat(db)
    return flat


@router.post("", response_model=CategoryResponse, status_code=201)
async def create_new_category(data: CategoryCreate, db: DBSession):
    cat = await create_category(db, DBCatCreate(
        name=data.name, parent_id=data.parent_id, description=data.description,
        color=data.color, icon=data.icon, order_index=data.order_index,
    ))
    cat = await get_category(db, cat.id)
    return CategoryResponse.model_validate(cat)


@router.get("/{cat_id}", response_model=CategoryResponse)
async def get_category_detail(cat_id: int, db: DBSession):
    cat = await get_category(db, cat_id)
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    return CategoryResponse.model_validate(cat)


@router.patch("/{cat_id}", response_model=CategoryResponse)
async def update_existing_category(cat_id: int, data: CategoryUpdate, db: DBSession):
    if data.parent_id is not None:
        cat = await move_category(db, cat_id, data.parent_id)
    else:
        cat = await update_category(db, cat_id, DBCatUpdate(
            name=data.name, description=data.description,
            color=data.color, icon=data.icon, order_index=data.order_index,
        ))
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    cat = await get_category(db, cat.id)
    return CategoryResponse.model_validate(cat)


@router.delete("/{cat_id}", status_code=204)
async def delete_existing_category(cat_id: int, db: DBSession):
    deleted = await delete_category(db, cat_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Category not found")

"""
Module: db/models/category
Description: Modèle Category avec auto-référence pour l'arborescence.
"""
from __future__ import annotations
import re
from typing import TYPE_CHECKING
from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from db.base import Base, TimestampMixin

if TYPE_CHECKING:
    from db.models.lead import Lead


class Category(Base, TimestampMixin):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(300), nullable=False)
    slug: Mapped[str] = mapped_column(String(300), nullable=False, unique=True, index=True)
    parent_id: Mapped[int | None] = mapped_column(
        ForeignKey("categories.id", ondelete="SET NULL"), nullable=True
    )
    description: Mapped[str | None] = mapped_column(String(1000))
    color: Mapped[str] = mapped_column(String(7), default="#10b981")
    icon: Mapped[str | None] = mapped_column(String(100))
    order_index: Mapped[int] = mapped_column(Integer, default=0)

    children: Mapped[list[Category]] = relationship(
        "Category", back_populates="parent", lazy="selectin"
    )
    parent: Mapped[Category | None] = relationship(
        "Category", back_populates="children", remote_side="Category.id"
    )
    leads: Mapped[list[Lead]] = relationship("Lead", back_populates="category")

    @staticmethod
    def to_slug(name: str) -> str:
        return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")

"""
Module: db/models/tag
Description: Modèle Tag pour les étiquettes custom ou auto-générées.
"""
from __future__ import annotations
import hashlib
import re
from typing import TYPE_CHECKING
from sqlalchemy import Boolean, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from db.base import Base, TimestampMixin

if TYPE_CHECKING:
    from db.models.lead import Lead


class Tag(Base, TimestampMixin):
    __tablename__ = "tags"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(200), nullable=False, unique=True, index=True)
    color: Mapped[str] = mapped_column(String(7), default="#6366f1")  # hex color
    description: Mapped[str | None] = mapped_column(String(500))
    is_auto: Mapped[bool] = mapped_column(Boolean, default=False)

    leads: Mapped[list[Lead]] = relationship(
        "Lead", secondary="lead_tags", back_populates="tags"
    )

    __table_args__ = (
        UniqueConstraint("name", name="uq_tag_name"),
    )

    @staticmethod
    def to_slug(name: str) -> str:
        """Slug URL : jamais vide (évite UNIQUE en chaîne vide / collisions)."""
        s = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
        if s:
            return s
        # Nom sans lettres/chiffres — suffixe déterministe (hash du nom)
        h = hashlib.sha256(name.encode("utf-8")).hexdigest()[:10]
        return f"tag-{h}"

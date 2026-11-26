"""
Module: db/models/lead
Description: Modèle SQLAlchemy pour les leads et la table d'association lead_tags.
             Champs: id, url, url_hash, emails, phones, scores, sector, etc.
"""
from __future__ import annotations
import hashlib
from datetime import datetime
from typing import TYPE_CHECKING
from sqlalchemy import (
    Boolean, DateTime, Float, ForeignKey, Index, Integer,
    String, Text, UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from db.base import Base, TimestampMixin
from db.json_type import JSONType

if TYPE_CHECKING:
    from db.models.tag import Tag
    from db.models.category import Category
    from db.models.lead_status_event import LeadStatusEvent
    from db.models.lead_appointment import LeadAppointment


class LeadTag(Base):
    """Table d'association many-to-many entre Lead et Tag."""
    __tablename__ = "lead_tags"

    lead_id: Mapped[int] = mapped_column(ForeignKey("leads.id", ondelete="CASCADE"), primary_key=True)
    tag_id: Mapped[int] = mapped_column(ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    __table_args__ = (
        Index("ix_lead_tags_lead_id", "lead_id"),
        Index("ix_lead_tags_tag_id", "tag_id"),
    )


class Lead(Base, TimestampMixin):
    """Un lead = un site web avec ses informations de contact et score qualité."""
    __tablename__ = "leads"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    url: Mapped[str] = mapped_column(String(2048), nullable=False)
    url_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    final_url: Mapped[str | None] = mapped_column(String(2048))
    company_name: Mapped[str | None] = mapped_column(String(500))
    emails: Mapped[list[str]] = mapped_column(JSONType, default=list)
    primary_email: Mapped[str | None] = mapped_column(Text, index=True)
    phones: Mapped[list[str]] = mapped_column(JSONType, default=list)
    primary_phone: Mapped[str | None] = mapped_column(String(500))
    address: Mapped[str | None] = mapped_column(String(1000))
    country: Mapped[str | None] = mapped_column(String(100), index=True)
    social_links: Mapped[dict[str, str]] = mapped_column(JSONType, default=dict)
    sector: Mapped[str | None] = mapped_column(String(200), index=True)
    detected_tech: Mapped[list[str]] = mapped_column(JSONType, default=list)
    meta_description: Mapped[str | None] = mapped_column(Text)
    quality_score: Mapped[float] = mapped_column(Float, default=0.0, index=True)
    category_id: Mapped[int | None] = mapped_column(ForeignKey("categories.id", ondelete="SET NULL"))
    status: Mapped[str] = mapped_column(String(50), default="nc", index=True)
    source: Mapped[str | None] = mapped_column(String(200))
    scraped_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    notes: Mapped[str | None] = mapped_column(Text)
    is_manual: Mapped[bool] = mapped_column(Boolean, default=False)
    is_favorite: Mapped[bool] = mapped_column(Boolean, default=False, index=True)

    tags: Mapped[list[Tag]] = relationship(
        "Tag", secondary="lead_tags", back_populates="leads", lazy="selectin"
    )
    category: Mapped[Category | None] = relationship("Category", back_populates="leads")
    status_events: Mapped[list["LeadStatusEvent"]] = relationship(
        "LeadStatusEvent",
        back_populates="lead",
    )
    appointments: Mapped[list["LeadAppointment"]] = relationship(
        "LeadAppointment",
        back_populates="lead",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        UniqueConstraint("url_hash", name="uq_lead_url_hash"),
    )

    @staticmethod
    def compute_hash(url: str) -> str:
        return hashlib.sha256(url.strip().lower().encode()).hexdigest()

"""
Événements horodatés de changement de statut sur un lead (pipeline membre).
"""
from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.base import Base, utcnow

if TYPE_CHECKING:
    from db.models.lead import Lead
    from db.models.user import User


class LeadStatusEvent(Base):
    """Journal d'une transition de statut sur un lead."""

    __tablename__ = "lead_status_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    lead_id: Mapped[int] = mapped_column(
        ForeignKey("leads.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    from_status: Mapped[str | None] = mapped_column(String(50), nullable=True)
    to_status: Mapped[str] = mapped_column(String(50), nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utcnow,
    )

    lead: Mapped["Lead"] = relationship("Lead", back_populates="status_events")
    user: Mapped["User | None"] = relationship("User", lazy="selectin")

    __table_args__ = (
        Index("ix_lead_status_events_lead_created", "lead_id", "created_at"),
    )

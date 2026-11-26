"""Agrégats de performance par membre (persistants, mis à jour avec le classement)."""
from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.base import Base, utcnow

if TYPE_CHECKING:
    from db.models.user import User


class UserPerformance(Base):
    """Une ligne par utilisateur : compteurs lifetime pour intégrité et rapports."""

    __tablename__ = "user_performance"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    # +1 à chaque fois qu’un lead est classé en « prometteur » (pas de décrément à la sortie / suppression).
    lifetime_prometteur_enters: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # Conservé pour compatibilité schéma ; non utilisé par le dashboard actuel.
    lifetime_prometteur_leaves: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    user: Mapped["User"] = relationship("User", back_populates="performance")


class PrometteurProductivityEvent(Base):
    """
    Événements append-only : uniquement « entered » (marquage prometteur).
    Aucune ligne créée lors d’une suppression de fiche.
    """

    __tablename__ = "prometteur_productivity_events"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    classification_id: Mapped[int] = mapped_column(
        ForeignKey("member_lead_classifications.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    event_type: Mapped[str] = mapped_column(nullable=False, default="entered")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

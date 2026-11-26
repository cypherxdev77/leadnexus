"""
Module: db/models/ai_analysis
Description: Résultat de l'analyse IA d'un lead (synthèse + email de prospection).
"""
from __future__ import annotations
from sqlalchemy import Boolean, String, Text, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship
from db.base import Base, TimestampMixin


class AiAnalysis(Base, TimestampMixin):
    __tablename__ = "ai_analyses"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    lead_id: Mapped[int] = mapped_column(Integer, ForeignKey("leads.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")
    # "pending" | "running" | "done" | "error" | "skipped"

    model_fast: Mapped[str | None] = mapped_column(String(100), nullable=True)
    model_smart: Mapped[str | None] = mapped_column(String(100), nullable=True)

    synthesis: Mapped[str | None] = mapped_column(Text, nullable=True)
    issues: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON array sérialisé

    email_subject: Mapped[str | None] = mapped_column(String(500), nullable=True)
    email_body: Mapped[str | None] = mapped_column(Text, nullable=True)

    # 4–5 accroches pour prospection téléphonique (JSON array de strings)
    call_hooks: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Filtrage email
    email_skipped: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    email_skip_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)

    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    lead: Mapped["Lead"] = relationship("Lead", lazy="select")  # type: ignore[name-defined]

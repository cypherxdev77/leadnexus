"""
Module: db/models/email_campaign
Description: Modèles pour les campagnes email et les envois individuels.
"""
from __future__ import annotations
from datetime import datetime
from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from db.base import Base, TimestampMixin
from db.json_type import JSONType


class EmailCampaign(Base, TimestampMixin):
    __tablename__ = "email_campaigns"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(500), nullable=False)
    subject: Mapped[str] = mapped_column(String(1000), nullable=False)
    body_template: Mapped[str] = mapped_column(Text, nullable=False)
    mode: Mapped[str] = mapped_column(String(20), nullable=False, default="template")
    # "template" = email générique Jinja2 | "ai" = brouillons générés par l'agent IA
    status: Mapped[str] = mapped_column(String(50), default="draft", index=True)
    filter_query: Mapped[dict] = mapped_column(JSONType, default=dict)
    total_recipients: Mapped[int] = mapped_column(Integer, default=0)
    sent_count: Mapped[int] = mapped_column(Integer, default=0)
    error_count: Mapped[int] = mapped_column(Integer, default=0)
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    sends: Mapped[list[EmailSend]] = relationship("EmailSend", back_populates="campaign", lazy="dynamic")


class EmailSend(Base):
    __tablename__ = "email_sends"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    campaign_id: Mapped[int] = mapped_column(
        ForeignKey("email_campaigns.id", ondelete="CASCADE"), index=True
    )
    lead_id: Mapped[int | None] = mapped_column(
        ForeignKey("leads.id", ondelete="SET NULL"), index=True
    )
    email_address: Mapped[str] = mapped_column(String(320), nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="pending", index=True)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    error_message: Mapped[str | None] = mapped_column(String(2000))
    sent_subject: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    sent_body: Mapped[str | None] = mapped_column(Text, nullable=True)

    campaign: Mapped[EmailCampaign] = relationship("EmailCampaign", back_populates="sends")

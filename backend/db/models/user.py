"""
Module: db/models/user
Description: Modèle utilisateur pour l'authentification (login/register).
"""
from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import Boolean, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.base import Base, TimestampMixin

if TYPE_CHECKING:
    from db.models.member_classement import MemberClassementActivityLog, MemberLeadClassification
    from db.models.user_performance import UserPerformance


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(320), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    name: Mapped[str] = mapped_column(String(500), nullable=False)
    avatar_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # admin | member (legacy setter) | setter | closer — défaut member.
    role: Mapped[str] = mapped_column(String(20), nullable=False, default="member")
    onboarding_completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Entreprise CrmNexus pour CA / commissions (`GET paid-invoice-revenue`) — assignée par l’admin.
    integration_crm_company_id: Mapped[str | None] = mapped_column(String(128), nullable=True)

    member_classifications: Mapped[list["MemberLeadClassification"]] = relationship(
        "MemberLeadClassification",
        foreign_keys="MemberLeadClassification.user_id",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    closer_assigned_classifications: Mapped[list["MemberLeadClassification"]] = relationship(
        "MemberLeadClassification",
        foreign_keys="MemberLeadClassification.assigned_closer_id",
        back_populates="assigned_closer",
    )
    classement_activity_logs: Mapped[list["MemberClassementActivityLog"]] = relationship(
        "MemberClassementActivityLog",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    performance: Mapped["UserPerformance | None"] = relationship(
        "UserPerformance",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )

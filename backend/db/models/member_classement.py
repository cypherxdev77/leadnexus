"""
Classement personnel des membres (Non contacté / Contactée / Prometteur), synchronisé en base.
Historique d'activité pour supervision admin.
"""
from __future__ import annotations

import json
from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.base import Base, TimestampMixin, utcnow
from db.json_type import JSONType

if TYPE_CHECKING:
    from db.models.user import User
    from db.models.lead import Lead
    from db.models.sales_script import SalesScript


class MemberLeadClassification(Base, TimestampMixin):
    """Une fiche de classement pour un utilisateur (copie depuis un lead base ou saisie manuelle)."""

    __tablename__ = "member_lead_classifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    source_lead_id: Mapped[int | None] = mapped_column(
        ForeignKey("leads.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    filtre: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    company_name: Mapped[str] = mapped_column(String(500), default="")
    url: Mapped[str] = mapped_column(String(2048), default="")
    primary_phone: Mapped[str] = mapped_column(String(100), default="")
    sector: Mapped[str] = mapped_column(String(200), default="")
    notes: Mapped[str] = mapped_column(Text, default="")
    resume_premier_appel: Mapped[str] = mapped_column(Text, default="")
    info_second_appel: Mapped[str] = mapped_column(Text, default="")
    resume_complement: Mapped[str] = mapped_column(Text, default="")
    raison_perte: Mapped[str] = mapped_column(Text, default="")
    resume_deuxieme_appel: Mapped[str] = mapped_column(Text, default="")
    closing_probleme: Mapped[str] = mapped_column(Text, default="")
    closing_urgence: Mapped[str] = mapped_column(String(16), default="")
    closing_timing_rappel: Mapped[str] = mapped_column(Text, default="")
    # Contexte pour le closer suivant (pool « attente de closing » après délégation).
    delegation_notes: Mapped[str] = mapped_column(Text, default="")
    # Qui a délégué vers « Attente closing » (affichage : préfixe email + rôle, pas l’email complet).
    delegated_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    delegated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    script_used_id: Mapped[int | None] = mapped_column(
        ForeignKey("sales_scripts.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    # Fiche « prometteur » : closer qui s’en occupe (null = encore dans le pool partagé).
    assigned_closer_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    # Données client facturation / légal (SIRET, adresse, contact…) — saisie closer en général.
    client_legal_json: Mapped[dict[str, Any]] = mapped_column(JSONType, default=dict)
    # Workflow envoi CrmNexus : demande closer → traitement admin (envoi ou réalignement).
    crm_export_status: Mapped[str] = mapped_column(String(32), nullable=False, default="none", index=True)
    crm_export_requested_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    crm_export_sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    crm_realignement_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    crm_realignement_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Référents CrmNexus après POST réussi (révocation = DELETE côté CRM).
    crm_external_contact_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    crm_external_company_id: Mapped[str | None] = mapped_column(String(128), nullable=True)

    user: Mapped["User"] = relationship("User", foreign_keys=[user_id], back_populates="member_classifications")
    assigned_closer: Mapped["User | None"] = relationship(
        "User",
        foreign_keys=[assigned_closer_id],
        back_populates="closer_assigned_classifications",
    )
    source_lead: Mapped["Lead | None"] = relationship("Lead", foreign_keys=[source_lead_id])
    script_used: Mapped["SalesScript | None"] = relationship("SalesScript", foreign_keys=[script_used_id])

    __table_args__ = (
        Index("ix_mlc_user_filtre", "user_id", "filtre"),
        Index("ix_mlc_pm_closer", "filtre", "assigned_closer_id"),
    )


class MemberClassementActivityLog(Base):
    """Journal append-only des actions (création, mise à jour, suppression) pour l'admin."""

    __tablename__ = "member_classement_activity"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    classification_id: Mapped[int | None] = mapped_column(
        ForeignKey("member_lead_classifications.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    action: Mapped[str] = mapped_column(String(32), nullable=False)
    snapshot_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    user: Mapped["User"] = relationship("User", back_populates="classement_activity_logs")

    __table_args__ = (Index("ix_mca_user_created", "user_id", "created_at"),)

    @staticmethod
    def snapshot_dumps(data: dict[str, Any]) -> str:
        return json.dumps(data, ensure_ascii=False, default=str)


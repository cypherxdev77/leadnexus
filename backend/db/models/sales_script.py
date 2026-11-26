"""Scripts de prospection / closing par secteur (hooks A/B/C)."""
from __future__ import annotations

from sqlalchemy import Boolean, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from db.base import Base, TimestampMixin


class SalesScript(Base, TimestampMixin):
    __tablename__ = "sales_scripts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    sector: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    role_target: Mapped[str] = mapped_column(String(16), nullable=False, default="both")
    hook_index: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    variant_label: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    content: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

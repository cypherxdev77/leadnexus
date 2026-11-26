"""widen_lead_primary_phone

SQLite acceptait des primary_phone > 50 car. ; PostgreSQL VARCHAR(50) les rejetait.

Revision ID: 2a7f3c1b9e44
Revises: 068168e6b75b
Create Date: 2026-04-06

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "2a7f3c1b9e44"
down_revision: Union[str, Sequence[str], None] = "068168e6b75b"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        "leads",
        "primary_phone",
        existing_type=sa.String(length=50),
        type_=sa.String(length=500),
        existing_nullable=True,
    )


def downgrade() -> None:
    op.alter_column(
        "leads",
        "primary_phone",
        existing_type=sa.String(length=500),
        type_=sa.String(length=50),
        existing_nullable=True,
    )

"""lead_primary_email_text

Données scrapées : primary_email peut dépasser 320 car. (HTML dans le champ).

Revision ID: 3b8e4d2a1c55
Revises: 2a7f3c1b9e44
Create Date: 2026-04-06

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "3b8e4d2a1c55"
down_revision: Union[str, Sequence[str], None] = "2a7f3c1b9e44"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_index("ix_leads_primary_email", table_name="leads")
    op.alter_column(
        "leads",
        "primary_email",
        existing_type=sa.String(length=320),
        type_=sa.Text(),
        existing_nullable=True,
    )
    op.create_index("ix_leads_primary_email", "leads", ["primary_email"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_leads_primary_email", table_name="leads")
    op.alter_column(
        "leads",
        "primary_email",
        existing_type=sa.Text(),
        type_=sa.String(length=320),
        existing_nullable=True,
    )
    op.create_index("ix_leads_primary_email", "leads", ["primary_email"], unique=False)

"""member_lead_classifications: delegated_by + delegated_at

Révision ID: c4f1a2b8d9e0
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "c4f1a2b8d9e0"
down_revision: Union[str, Sequence[str], None] = "3b8e4d2a1c55"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "member_lead_classifications",
        sa.Column("delegated_by_user_id", sa.Integer(), nullable=True),
    )
    op.add_column(
        "member_lead_classifications",
        sa.Column("delegated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_foreign_key(
        "fk_mlc_delegated_by_user",
        "member_lead_classifications",
        "users",
        ["delegated_by_user_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index(
        "ix_mlc_delegated_by_user_id",
        "member_lead_classifications",
        ["delegated_by_user_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_mlc_delegated_by_user_id", table_name="member_lead_classifications")
    op.drop_constraint("fk_mlc_delegated_by_user", "member_lead_classifications", type_="foreignkey")
    op.drop_column("member_lead_classifications", "delegated_at")
    op.drop_column("member_lead_classifications", "delegated_by_user_id")

"""add idempotency records

Revision ID: 7b1a0c9f4d21
Revises: 0192ebea2cff
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "7b1a0c9f4d21"
down_revision: Union[str, None] = "0192ebea2cff"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "idempotency_records",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=64), nullable=False),
        sa.Column("operation", sa.String(length=64), nullable=False),
        sa.Column("key", sa.String(length=128), nullable=False),
        sa.Column("request_fingerprint", sa.String(length=64), nullable=False),
        sa.Column("response_status", sa.Integer(), nullable=False),
        sa.Column("response_json", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "operation", "key", name="uq_idempotency_scope"),
    )
    op.create_index("idx_idempotency_created", "idempotency_records", ["created_at"], unique=False)


def downgrade() -> None:
    op.drop_index("idx_idempotency_created", table_name="idempotency_records")
    op.drop_table("idempotency_records")

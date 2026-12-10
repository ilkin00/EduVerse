"""users.avatar: VARCHAR(500) -> TEXT (base64 data URI avatar'ları sığsın)

Revision ID: b7d3f1a2c9e4
Revises: a1c4e7b9d210
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'b7d3f1a2c9e4'
down_revision: Union[str, Sequence[str], None] = 'a1c4e7b9d210'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column('users', 'avatar', existing_type=sa.String(length=500), type_=sa.Text(), existing_nullable=True)


def downgrade() -> None:
    op.alter_column('users', 'avatar', existing_type=sa.Text(), type_=sa.String(length=500), existing_nullable=True)

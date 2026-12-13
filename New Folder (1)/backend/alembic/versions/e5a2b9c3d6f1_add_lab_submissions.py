"""add lab_submissions (programming lab)

Revision ID: e5a2b9c3d6f1
Revises: d4f1a8b2c7e5
Create Date: 2026-12-12 07:50:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'e5a2b9c3d6f1'
down_revision: Union[str, Sequence[str], None] = 'd4f1a8b2c7e5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    if 'lab_submissions' in set(sa.inspect(op.get_bind()).get_table_names()):   # idempotent
        return
    op.create_table(
        'lab_submissions',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('exercise_id', sa.String(60), nullable=False),
        sa.Column('language', sa.String(20), nullable=False),
        sa.Column('code', sa.Text(), nullable=False),
        sa.Column('verdict', sa.String(20), nullable=False),
        sa.Column('passed', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('total', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('time_ms', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index('ix_lab_submissions_id', 'lab_submissions', ['id'])
    op.create_index('ix_lab_submissions_user_id', 'lab_submissions', ['user_id'])
    op.create_index('ix_lab_submissions_exercise_id', 'lab_submissions', ['exercise_id'])


def downgrade() -> None:
    op.drop_table('lab_submissions')

"""add labs: user_labs, lab_experiments

Revision ID: d4f1a8b2c7e5
Revises: c8e2f4a6b1d3
Create Date: 2026-12-12 02:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'd4f1a8b2c7e5'
down_revision: Union[str, Sequence[str], None] = 'c8e2f4a6b1d3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    existing = set(sa.inspect(op.get_bind()).get_table_names())   # idempotent
    if 'user_labs' not in existing:
        op.create_table(
            'user_labs',
            sa.Column('id', sa.Integer(), primary_key=True),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('lab_slug', sa.String(50), nullable=False),
            sa.Column('installed_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.Column('last_opened_at', sa.DateTime(timezone=True), nullable=True),
            sa.UniqueConstraint('user_id', 'lab_slug', name='uq_user_lab'),
        )
        op.create_index('ix_user_labs_id', 'user_labs', ['id'])
        op.create_index('ix_user_labs_user_id', 'user_labs', ['user_id'])
        op.create_index('ix_user_labs_lab_slug', 'user_labs', ['lab_slug'])
    if 'lab_experiments' not in existing:
        op.create_table(
            'lab_experiments',
            sa.Column('id', sa.Integer(), primary_key=True),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('lab_slug', sa.String(50), nullable=False),
            sa.Column('kind', sa.String(30), nullable=False),
            sa.Column('title', sa.String(200), nullable=False),
            sa.Column('payload', sa.JSON(), nullable=False),
            sa.Column('result', sa.JSON(), nullable=True),
            sa.Column('notes', sa.Text(), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index('ix_lab_experiments_id', 'lab_experiments', ['id'])
        op.create_index('ix_lab_experiments_user_id', 'lab_experiments', ['user_id'])
        op.create_index('ix_lab_experiments_lab_slug', 'lab_experiments', ['lab_slug'])


def downgrade() -> None:
    op.drop_table('lab_experiments')
    op.drop_table('user_labs')

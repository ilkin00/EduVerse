"""add billing: promo codes, payments, subscription expiry

Revision ID: c8e2f4a6b1d3
Revises: a1c4e7b9d210
Create Date: 2026-12-09 01:30:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'c8e2f4a6b1d3'
down_revision: Union[str, Sequence[str], None] = 'a1c4e7b9d210'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Idempotent: tablo/kolon zaten varsa (ör. veritabanı elle kurulduysa) atlar
    insp = sa.inspect(op.get_bind())
    if 'subscription_expires_at' not in [c['name'] for c in insp.get_columns('users')]:
        op.add_column('users', sa.Column('subscription_expires_at', sa.DateTime(timezone=True), nullable=True))
    existing = set(insp.get_table_names())
    if {'promo_codes', 'promo_redemptions', 'payments'} <= existing:
        return
    op.create_table(
        'promo_codes',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('code', sa.String(64), nullable=False),
        sa.Column('percent', sa.Integer(), nullable=False),
        sa.Column('max_uses', sa.Integer(), nullable=True),
        sa.Column('used_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('plans', sa.String(200), nullable=True),
        sa.Column('active', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('note', sa.String(200), nullable=True),
        sa.Column('created_by', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index('ix_promo_codes_id', 'promo_codes', ['id'])
    op.create_index('ix_promo_codes_code', 'promo_codes', ['code'], unique=True)
    op.create_table(
        'promo_redemptions',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('promo_id', sa.Integer(), sa.ForeignKey('promo_codes.id', ondelete='CASCADE'), nullable=False),
        sa.Column('payment_id', sa.String(36), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint('user_id', 'promo_id', name='uq_promo_user'),
    )
    op.create_index('ix_promo_redemptions_user_id', 'promo_redemptions', ['user_id'])
    op.create_index('ix_promo_redemptions_promo_id', 'promo_redemptions', ['promo_id'])
    op.create_table(
        'payments',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('plan', sa.String(50), nullable=False),
        sa.Column('period', sa.String(20), nullable=False),
        sa.Column('currency', sa.String(8), nullable=False, server_default='RUB'),
        sa.Column('original_minor', sa.Integer(), nullable=False),
        sa.Column('amount_minor', sa.Integer(), nullable=False),
        sa.Column('discount_percent', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('promo_id', sa.Integer(), sa.ForeignKey('promo_codes.id', ondelete='SET NULL'), nullable=True),
        sa.Column('status', sa.String(20), nullable=False, server_default='pending'),
        sa.Column('provider', sa.String(30), nullable=False, server_default='none'),
        sa.Column('provider_payment_id', sa.String(100), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('paid_at', sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index('ix_payments_user_id', 'payments', ['user_id'])


def downgrade() -> None:
    op.drop_index('ix_payments_user_id', table_name='payments')
    op.drop_table('payments')
    op.drop_index('ix_promo_redemptions_promo_id', table_name='promo_redemptions')
    op.drop_index('ix_promo_redemptions_user_id', table_name='promo_redemptions')
    op.drop_table('promo_redemptions')
    op.drop_index('ix_promo_codes_code', table_name='promo_codes')
    op.drop_index('ix_promo_codes_id', table_name='promo_codes')
    op.drop_table('promo_codes')
    op.drop_column('users', 'subscription_expires_at')

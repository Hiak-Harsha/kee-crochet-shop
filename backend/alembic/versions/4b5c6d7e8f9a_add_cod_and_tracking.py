"""add_cod_and_tracking_to_orders

Revision ID: 4b5c6d7e8f9a
Revises: 3a4b5c6d7e8f
Create Date: 2026-12-22 23:55:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '4b5c6d7e8f9a'
down_revision: Union[str, Sequence[str], None] = '3a4b5c6d7e8f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('orders') as batch_op:
        batch_op.add_column(sa.Column('payment_method', sa.String(length=30), nullable=False, server_default='razorpay'))
        batch_op.add_column(sa.Column('courier_name', sa.String(length=100), nullable=True))
        batch_op.add_column(sa.Column('tracking_number', sa.String(length=120), nullable=True))
        batch_op.add_column(sa.Column('tracking_url', sa.String(length=500), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('orders') as batch_op:
        batch_op.drop_column('tracking_url')
        batch_op.drop_column('tracking_number')
        batch_op.drop_column('courier_name')
        batch_op.drop_column('payment_method')

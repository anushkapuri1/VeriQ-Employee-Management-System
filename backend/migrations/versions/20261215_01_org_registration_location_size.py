"""Add organization size category, employee count, district, pincode, and company_address fields.

Revision ID: 20261215_01
Revises:
Create Date: 2026-12-15 22:32:00
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


# revision identifiers, used by Alembic.
revision = '20261215_01'
down_revision = None
branch_labels = None
depends_on = None


def _existing_columns(table_name):
    bind = op.get_bind()
    insp = inspect(bind)
    return {col['name'] for col in insp.get_columns(table_name)}


def upgrade():
    company_cols = _existing_columns('companies')
    with op.batch_alter_table('companies', schema=None) as batch_op:
        if 'company_size_category' not in company_cols:
            batch_op.add_column(sa.Column('company_size_category', sa.String(length=60), nullable=True))
        if 'total_employee_count' not in company_cols:
            batch_op.add_column(sa.Column('total_employee_count', sa.Integer(), nullable=True))
        if 'district' not in company_cols:
            batch_op.add_column(sa.Column('district', sa.String(length=120), nullable=True))
        if 'pincode' not in company_cols:
            batch_op.add_column(sa.Column('pincode', sa.String(length=20), nullable=True))
        if 'company_address' not in company_cols:
            batch_op.add_column(sa.Column('company_address', sa.Text(), nullable=True))

    reg_cols = _existing_columns('registration_requests')
    with op.batch_alter_table('registration_requests', schema=None) as batch_op:
        if 'company_size_category' not in reg_cols:
            batch_op.add_column(sa.Column('company_size_category', sa.String(length=60), nullable=True))
        if 'total_employee_count' not in reg_cols:
            batch_op.add_column(sa.Column('total_employee_count', sa.Integer(), nullable=True))
        if 'country' not in reg_cols:
            batch_op.add_column(sa.Column('country', sa.String(length=80), nullable=True))
        if 'state' not in reg_cols:
            batch_op.add_column(sa.Column('state', sa.String(length=120), nullable=True))
        if 'district' not in reg_cols:
            batch_op.add_column(sa.Column('district', sa.String(length=120), nullable=True))
        if 'city' not in reg_cols:
            batch_op.add_column(sa.Column('city', sa.String(length=120), nullable=True))
        if 'pincode' not in reg_cols:
            batch_op.add_column(sa.Column('pincode', sa.String(length=20), nullable=True))
        if 'company_address' not in reg_cols:
            batch_op.add_column(sa.Column('company_address', sa.Text(), nullable=True))


def downgrade():
    reg_cols = _existing_columns('registration_requests')
    with op.batch_alter_table('registration_requests', schema=None) as batch_op:
        for col in ('company_address', 'pincode', 'city', 'district', 'state', 'country', 'total_employee_count', 'company_size_category'):
            if col in reg_cols:
                batch_op.drop_column(col)

    company_cols = _existing_columns('companies')
    with op.batch_alter_table('companies', schema=None) as batch_op:
        for col in ('company_address', 'pincode', 'district', 'total_employee_count', 'company_size_category'):
            if col in company_cols:
                batch_op.drop_column(col)

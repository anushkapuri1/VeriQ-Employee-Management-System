"""Add role-based onboarding metadata columns to invitations and registration_requests.

Revision ID: 20261216_01
Revises: 20261215_01
Create Date: 2026-12-16 12:45:00
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


# revision identifiers, used by Alembic.
revision = '20261216_01'
down_revision = '20261215_01'
branch_labels = None
depends_on = None


def _existing_columns(table_name):
    bind = op.get_bind()
    insp = inspect(bind)
    return {col['name'] for col in insp.get_columns(table_name)}


def _add_onboarding_columns(table_name):
    cols = _existing_columns(table_name)
    with op.batch_alter_table(table_name, schema=None) as batch_op:
        if 'location_id' not in cols:
            batch_op.add_column(sa.Column('location_id', sa.Integer(), nullable=True))
            batch_op.create_foreign_key(
                f'fk_{table_name}_location_id',
                'company_locations',
                ['location_id'],
                ['id'],
                ondelete='SET NULL',
            )
        if 'employee_code' not in cols:
            batch_op.add_column(sa.Column('employee_code', sa.String(length=50), nullable=True))
        if 'employment_type' not in cols:
            batch_op.add_column(sa.Column('employment_type', sa.String(length=40), nullable=True))
        if 'team_name' not in cols:
            batch_op.add_column(sa.Column('team_name', sa.String(length=120), nullable=True))
        if 'reporting_manager_name' not in cols:
            batch_op.add_column(sa.Column('reporting_manager_name', sa.String(length=150), nullable=True))
        if 'audit_scope' not in cols:
            batch_op.add_column(sa.Column('audit_scope', sa.String(length=150), nullable=True))


def _drop_onboarding_columns(table_name):
    cols = _existing_columns(table_name)
    with op.batch_alter_table(table_name, schema=None) as batch_op:
        for col in ('audit_scope', 'reporting_manager_name', 'team_name', 'employment_type', 'employee_code'):
            if col in cols:
                batch_op.drop_column(col)
        if 'location_id' in cols:
            batch_op.drop_constraint(f'fk_{table_name}_location_id', type_='foreignkey')
            batch_op.drop_column('location_id')


def upgrade():
    _add_onboarding_columns('invitations')
    _add_onboarding_columns('registration_requests')


def downgrade():
    _drop_onboarding_columns('registration_requests')
    _drop_onboarding_columns('invitations')

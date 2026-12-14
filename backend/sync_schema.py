import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app import create_app, db
from sqlalchemy import text, inspect


def _ensure_columns(conn, table_name, existing_cols, col_defs):
    for col_name, sql_def in col_defs:
        if col_name not in existing_cols:
            conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {sql_def};"))
            print(f"Added {table_name}.{col_name}")


def sync_schema():
    app = create_app('development')
    with app.app_context():
        print("Starting multi-industry schema sync...")
        inspector = inspect(db.engine)

        # 1. Create all missing tables safely (including new RBAC, industry, teams, skills, attendance, leaves, documents)
        db.create_all()
        print("db.create_all() executed.")

        # 2. Add missing columns to existing tables non-destructively
        company_cols = [c['name'] for c in inspector.get_columns('companies')]
        membership_cols = [c['name'] for c in inspector.get_columns('company_memberships')]
        emp_cols = [c['name'] for c in inspector.get_columns('employees')]
        user_cols = [c['name'] for c in inspector.get_columns('users')]
        inv_cols = [c['name'] for c in inspector.get_columns('invitations')]

        with db.engine.connect() as conn:
            _ensure_columns(conn, 'users', user_cols, [
                ('registration_status', "VARCHAR(50) DEFAULT 'active' NOT NULL"),
                ('selected_role_label', 'VARCHAR(120)'),
                ('user_designation', 'VARCHAR(150)'),
                ('terms_accepted_at', 'TIMESTAMP WITH TIME ZONE'),
            ])

            _ensure_columns(conn, 'invitations', inv_cols, [
                ('designation', 'VARCHAR(150)'),
                ('intended_role_label', 'VARCHAR(120)'),
                ('custom_role_id', 'INTEGER REFERENCES roles(id) ON DELETE SET NULL'),
                ('max_uses', 'INTEGER DEFAULT 1 NOT NULL'),
                ('use_count', 'INTEGER DEFAULT 0 NOT NULL'),
            ])
            _ensure_columns(conn, 'companies', company_cols, [
                ('company_size', 'VARCHAR(50)'),
                ('state', 'VARCHAR(100)'),
                ('city', 'VARCHAR(100)'),
                ('official_email', 'VARCHAR(255)'),
                ('contact_number', 'VARCHAR(50)'),
                ('owner_name', 'VARCHAR(150)'),
                ('owner_email', 'VARCHAR(255)'),
                ('description', 'TEXT'),
                ('logo_url', 'TEXT'),
                ('website', 'VARCHAR(255)'),
                ('email_verified_at', 'TIMESTAMP WITH TIME ZONE'),
                ('reviewed_at', 'TIMESTAMP WITH TIME ZONE'),
                ('reviewed_by_id', 'INTEGER REFERENCES users(id) ON DELETE SET NULL'),
                ('review_notes', 'TEXT'),
            ])

            _ensure_columns(conn, 'company_memberships', membership_cols, [
                ('custom_role_id', 'INTEGER REFERENCES roles(id) ON DELETE SET NULL'),
            ])

            _ensure_columns(conn, 'employees', emp_cols, [
                ('location_id', 'INTEGER REFERENCES company_locations(id) ON DELETE SET NULL'),
                ('reporting_manager_id', 'INTEGER REFERENCES employees(id) ON DELETE SET NULL'),
                ('designation', 'VARCHAR(120)'),
                ('employment_type', "VARCHAR(40) DEFAULT 'full_time' NOT NULL"),
                ('is_approved', 'BOOLEAN DEFAULT TRUE NOT NULL'),
                ('is_archived', 'BOOLEAN DEFAULT FALSE NOT NULL'),
                ('resignation_date', 'DATE'),
                ('offboarding_date', 'DATE'),
                ('offboarding_reason', 'TEXT'),
                ('final_settlement_amount', 'NUMERIC(14, 2)'),
                ('final_settlement_status', 'VARCHAR(40)'),
                ('custom_fields_json', 'JSON'),
            ])

            conn.commit()

        # 3. Seed RBAC permissions & backfill industry workspace config for existing companies
        from app.services.rbac_service import RBACService
        from app.services.industry_engine import IndustryEngine
        from app.models.company import Company

        RBACService.ensure_permissions_seeded()
        IndustryEngine.seed_industries_catalog()
        for comp in Company.query.all():
            IndustryEngine.get_or_create_config(comp)
            print(f"Verified workspace config for Company #{comp.id}: {comp.name} ({comp.industry})")

        print("Multi-industry schema sync & backfill completed successfully!")


if __name__ == '__main__':
    sync_schema()

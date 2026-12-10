import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app import create_app, db
from sqlalchemy import text, inspect

def sync_schema():
    app = create_app('development')
    with app.app_context():
        print("Starting schema sync...")
        inspector = inspect(db.engine)
        existing_tables = inspector.get_table_names()

        # 1. Create all missing tables
        db.create_all()
        print("db.create_all() executed.")

        # 2. Check and add columns to companies if missing
        company_cols = [c['name'] for c in inspector.get_columns('companies')]
        with db.engine.connect() as conn:
            if 'reviewed_at' not in company_cols:
                conn.execute(text("ALTER TABLE companies ADD COLUMN reviewed_at TIMESTAMP WITH TIME ZONE;"))
                print("Added companies.reviewed_at")
            if 'reviewed_by_id' not in company_cols:
                conn.execute(text("ALTER TABLE companies ADD COLUMN reviewed_by_id INTEGER REFERENCES users(id) ON DELETE SET NULL;"))
                print("Added companies.reviewed_by_id")
            if 'review_notes' not in company_cols:
                conn.execute(text("ALTER TABLE companies ADD COLUMN review_notes TEXT;"))
                print("Added companies.review_notes")

            # 3. Check and add is_approved to employees if missing
            emp_cols = [c['name'] for c in inspector.get_columns('employees')]
            if 'is_approved' not in emp_cols:
                conn.execute(text("ALTER TABLE employees ADD COLUMN is_approved BOOLEAN DEFAULT TRUE NOT NULL;"))
                print("Added employees.is_approved")

            conn.commit()

        print("Schema sync completed successfully!")

if __name__ == '__main__':
    sync_schema()

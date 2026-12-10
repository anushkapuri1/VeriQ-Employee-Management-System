import os
import sys
import sqlite3

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app import create_app, db
from app.models import (
    Company, User, Department, Employee, AuditLog,
    DataQualityIssue, QualityTarget, ValidationEvent,
    TqmInitiative, FishboneCause, CorrectionRequest,
    Notification, Invitation
)

app = create_app('development')

with app.app_context():
    # 1. Add missing columns safely via PRAGMA
    db_path = os.path.join(app.instance_path, 'veriq.db')
    if os.path.exists(db_path):
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()

        # Check companies table
        cursor.execute("PRAGMA table_info(companies)")
        company_cols = [c[1] for c in cursor.fetchall()]
        if 'status' not in company_cols:
            print("Adding status to companies...")
            cursor.execute("ALTER TABLE companies ADD COLUMN status VARCHAR(30) DEFAULT 'active' NOT NULL")
        if 'is_active' not in company_cols:
            print("Adding is_active to companies...")
            cursor.execute("ALTER TABLE companies ADD COLUMN is_active BOOLEAN DEFAULT 1 NOT NULL")

        # Check users table
        cursor.execute("PRAGMA table_info(users)")
        user_cols = [c[1] for c in cursor.fetchall()]
        if 'employee_id' not in user_cols:
            print("Adding employee_id to users...")
            cursor.execute("ALTER TABLE users ADD COLUMN employee_id INTEGER REFERENCES employees(id) ON DELETE SET NULL")

        conn.commit()
        conn.close()

    # 2. Create any missing tables (e.g. correction_requests, notifications, invitations)
    db.create_all()
    print("Database migration completed successfully.")

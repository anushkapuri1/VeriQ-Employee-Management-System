import os
import sqlite3
from datetime import datetime, timezone

db_path = os.path.join(os.path.dirname(__file__), 'instance', 'veriq.db')
print(f"Migrating database: {db_path}")

conn = sqlite3.connect(db_path)
cur = conn.cursor()

def column_exists(table, column):
    cur.execute(f"PRAGMA table_info({table})")
    cols = [r[1] for r in cur.fetchall()]
    return column in cols

# 1. Create companies table
cur.execute("""
CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(150) NOT NULL,
    normalized_name VARCHAR(150) NOT NULL UNIQUE,
    website VARCHAR(255),
    country VARCHAR(100) DEFAULT 'India',
    contact_email VARCHAR(255),
    created_at DATETIME,
    updated_at DATETIME
)
""")

# 2. Insert default company if not present
now_iso = datetime.now(timezone.utc).isoformat()
cur.execute("SELECT id FROM companies WHERE id = 1")
row = cur.fetchone()
if not row:
    cur.execute("""
    INSERT INTO companies (id, name, normalized_name, website, country, contact_email, created_at, updated_at)
    VALUES (1, 'VeriQ Enterprise Systems', 'veriq enterprise systems', 'https://veriq.io', 'India', 'admin@veriq.io', ?, ?)
    """, (now_iso, now_iso))
    print("Inserted default company: VeriQ Enterprise Systems (id=1)")
else:
    print("Default company already exists (id=1)")

# 3. Alter users table
if not column_exists('users', 'company_id'):
    cur.execute("ALTER TABLE users ADD COLUMN company_id INTEGER REFERENCES companies(id)")
    print("Added company_id to users")
cur.execute("UPDATE users SET company_id = 1 WHERE company_id IS NULL")

# 4. Alter employees table
if not column_exists('employees', 'company_id'):
    cur.execute("ALTER TABLE employees ADD COLUMN company_id INTEGER REFERENCES companies(id)")
    print("Added company_id to employees")
if not column_exists('employees', 'country'):
    cur.execute("ALTER TABLE employees ADD COLUMN country VARCHAR(100) DEFAULT 'India'")
    print("Added country to employees")
if not column_exists('employees', 'salary_currency'):
    cur.execute("ALTER TABLE employees ADD COLUMN salary_currency VARCHAR(3) DEFAULT 'INR'")
    print("Added salary_currency to employees")

cur.execute("UPDATE employees SET company_id = 1 WHERE company_id IS NULL")
cur.execute("UPDATE employees SET country = 'India' WHERE country IS NULL OR country = ''")
cur.execute("UPDATE employees SET salary_currency = 'INR' WHERE salary_currency IS NULL OR salary_currency = ''")

# 5. Alter departments table
if not column_exists('departments', 'company_id'):
    cur.execute("ALTER TABLE departments ADD COLUMN company_id INTEGER REFERENCES companies(id)")
    print("Added company_id to departments")
cur.execute("UPDATE departments SET company_id = 1 WHERE company_id IS NULL")

# 6. Alter audit_logs table
if not column_exists('audit_logs', 'company_id'):
    cur.execute("ALTER TABLE audit_logs ADD COLUMN company_id INTEGER REFERENCES companies(id)")
    print("Added company_id to audit_logs")
cur.execute("UPDATE audit_logs SET company_id = 1 WHERE company_id IS NULL")

# 7. Alter data_quality_issues table
if not column_exists('data_quality_issues', 'company_id'):
    cur.execute("ALTER TABLE data_quality_issues ADD COLUMN company_id INTEGER REFERENCES companies(id)")
    print("Added company_id to data_quality_issues")
cur.execute("UPDATE data_quality_issues SET company_id = 1 WHERE company_id IS NULL")

# 8. Alter quality_targets table
if not column_exists('quality_targets', 'company_id'):
    cur.execute("ALTER TABLE quality_targets ADD COLUMN company_id INTEGER REFERENCES companies(id)")
    print("Added company_id to quality_targets")
cur.execute("UPDATE quality_targets SET company_id = 1 WHERE company_id IS NULL")

# 9. Alter validation_events table
if not column_exists('validation_events', 'company_id'):
    cur.execute("ALTER TABLE validation_events ADD COLUMN company_id INTEGER REFERENCES companies(id)")
    print("Added company_id to validation_events")
cur.execute("UPDATE validation_events SET company_id = 1 WHERE company_id IS NULL")

# 10. Alter tqm_initiatives table
if not column_exists('tqm_initiatives', 'company_id'):
    cur.execute("ALTER TABLE tqm_initiatives ADD COLUMN company_id INTEGER REFERENCES companies(id)")
    print("Added company_id to tqm_initiatives")
cur.execute("UPDATE tqm_initiatives SET company_id = 1 WHERE company_id IS NULL")

# 11. Alter fishbone_causes table
if not column_exists('fishbone_causes', 'company_id'):
    cur.execute("ALTER TABLE fishbone_causes ADD COLUMN company_id INTEGER REFERENCES companies(id)")
    print("Added company_id to fishbone_causes")
cur.execute("UPDATE fishbone_causes SET company_id = 1 WHERE company_id IS NULL")

conn.commit()
conn.close()
print("Migration completed successfully!")

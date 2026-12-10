import sqlite3
import os

db_path = os.path.join(os.path.dirname(__file__), 'instance', 'veriq.db')

if not os.path.exists(db_path):
    print(f"Database not found at {db_path}")
    exit(1)

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

def get_existing_columns(table_name):
    cursor.execute(f"PRAGMA table_info({table_name})")
    return [row[1] for row in cursor.fetchall()]

audit_cols = get_existing_columns('audit_logs')
print("Current audit_logs columns:", audit_cols)

new_audit_columns = [
    ('failure_stage', 'VARCHAR(50)'),
    ('failure_reason', 'TEXT'),
    ('status_code', 'INTEGER'),
    ('is_transaction_rolled_back', 'BOOLEAN DEFAULT 0 NOT NULL')
]

for col_name, col_type in new_audit_columns:
    if col_name not in audit_cols:
        print(f"Adding column {col_name} ({col_type}) to audit_logs...")
        cursor.execute(f"ALTER TABLE audit_logs ADD COLUMN {col_name} {col_type}")

inv_cols = get_existing_columns('invitations')
print("Current invitations columns:", inv_cols)

new_inv_columns = [
    ('delivery_status', "VARCHAR(30) DEFAULT 'QUEUED' NOT NULL"),
    ('delivery_error', 'TEXT'),
    ('last_attempt_at', 'DATETIME'),
    ('retry_count', 'INTEGER DEFAULT 0 NOT NULL')
]

for col_name, col_type in new_inv_columns:
    if col_name not in inv_cols:
        print(f"Adding column {col_name} ({col_type}) to invitations...")
        cursor.execute(f"ALTER TABLE invitations ADD COLUMN {col_name} {col_type}")

# Create indexes if they don't exist
try:
    cursor.execute("CREATE INDEX IF NOT EXISTS ix_audit_logs_failure_stage ON audit_logs (failure_stage)")
    cursor.execute("CREATE INDEX IF NOT EXISTS ix_audit_logs_result ON audit_logs (result)")
    cursor.execute("CREATE INDEX IF NOT EXISTS ix_audit_logs_correlation_id ON audit_logs (correlation_id)")
except Exception as e:
    print("Index creation notice:", e)

conn.commit()
conn.close()
print("Migration completed successfully!")

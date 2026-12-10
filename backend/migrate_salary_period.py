import sqlite3
import os

db_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'instance', 'veriq.db')
print(f"Connecting to database at {db_path}...")

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

cursor.execute("PRAGMA table_info(employees)")
cols = [row[1] for row in cursor.fetchall()]

if 'salary_period' not in cols:
    print("Adding 'salary_period' column to employees table...")
    cursor.execute("ALTER TABLE employees ADD COLUMN salary_period VARCHAR(10) DEFAULT 'Annual'")
    conn.commit()
    print("Added 'salary_period' successfully with default 'Annual'.")
else:
    print("'salary_period' column already exists.")

# Verify
cursor.execute("SELECT id, full_name, salary, salary_currency, salary_period FROM employees LIMIT 5")
print("Sample rows:", cursor.fetchall())

conn.close()

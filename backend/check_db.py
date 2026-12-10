import psycopg2

conn = psycopg2.connect('postgresql://postgres@localhost:5432/veriq')
cur = conn.cursor()
cur.execute("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name;")
tables = [r[0] for r in cur.fetchall()]
print(f"Total tables: {len(tables)}")
for t in tables:
    print(f"  - {t}")

cur.execute("SELECT count(*) FROM validation_rules;")
print(f"Validation rules count: {cur.fetchone()[0]}")

cur.close()
conn.close()

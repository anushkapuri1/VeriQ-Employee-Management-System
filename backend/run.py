import os
import sys
import socket
import subprocess
import time

def ensure_postgres_running():
    """Ensures PostgreSQL daemon is running, auto-recovering from reboot/stale lock file if needed."""
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.settimeout(0.8)
    try:
        s.connect(('127.0.0.1', 5432))
        s.close()
        return
    except Exception:
        s.close()

    data_dir = r"C:\Users\ANUSHKA GOSWAMI\.gemini\antigravity\scratch\pgsql_data"
    pid_file = os.path.join(data_dir, "postmaster.pid")
    if os.path.exists(pid_file):
        try:
            os.remove(pid_file)
            print("[INFO] Cleared stale postmaster.pid lock file.")
        except Exception:
            pass

    pg_bin = r"C:\Users\ANUSHKA GOSWAMI\.gemini\antigravity\scratch\pgsql_extracted\pgsql\bin\postgres.exe"
    if os.path.exists(pg_bin) and os.path.exists(data_dir):
        print("[INFO] Starting PostgreSQL server on port 5432...")
        flags = getattr(subprocess, 'CREATE_NEW_PROCESS_GROUP', 0)
        subprocess.Popen([pg_bin, "-D", data_dir], creationflags=flags)
        for _ in range(12):
            time.sleep(0.5)
            chk = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            chk.settimeout(0.5)
            try:
                chk.connect(('127.0.0.1', 5432))
                chk.close()
                print("[INFO] PostgreSQL database is ready and accepting connections!")
                return
            except Exception:
                chk.close()

if not os.environ.get('DATABASE_URL'):
    os.environ['DATABASE_URL'] = 'postgresql://postgres:postgres@localhost:5432/veriq'

ensure_postgres_running()

from app import create_app
from app.models.base import db
from app.services.validation_engine import ValidationEngine

app = create_app(os.environ.get('FLASK_ENV', 'development'))

@app.cli.command("init-db")
def init_db():
    """Initializes database schema and default validation rules."""
    with app.app_context():
        db.create_all()
        ValidationEngine.seed_default_rules()
        print("Database schema created and 15 validation rules seeded successfully!")

if __name__ == '__main__':
    with app.app_context():
        db.create_all()
        ValidationEngine.seed_default_rules()
    app.run(host='0.0.0.0', port=5000, debug=True)

import os
from sqlalchemy import inspect
from flask_migrate import upgrade as alembic_upgrade, stamp as alembic_stamp
from app import create_app
from app.models.base import db
from app.services.validation_engine import ValidationEngine
from app.services.industry_engine import IndustryEngine

app = create_app(os.environ.get('FLASK_ENV', 'production'))


def deploy_init():
    """
    Idempotent production database bootstrap for fresh or existing PostgreSQL databases:
    - Creates baseline schema if initializing a brand-new database (never drops existing tables/data).
    - Runs Alembic upgrades cleanly to head.
    - Seeds default ValidationRule and Industry catalog rows idempotently.
    """
    with app.app_context():
        insp = inspect(db.engine)
        has_users = insp.has_table('users')
        has_alembic = insp.has_table('alembic_version')

        if not has_users:
            db.create_all()
            alembic_stamp(revision='head')
        elif not has_alembic:
            alembic_upgrade()
        else:
            alembic_upgrade()

        ValidationEngine.seed_default_rules()
        IndustryEngine.seed_industries_catalog()


@app.cli.command('deploy-init')
def deploy_init_cmd():
    """CLI entrypoint executed during production deployment build/start."""
    deploy_init()
    print('VeriQ production database migration and baseline catalog verified.')

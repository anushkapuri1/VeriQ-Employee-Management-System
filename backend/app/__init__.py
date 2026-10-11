from flask import Flask, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_login import LoginManager
from flask_cors import CORS
from config import config

db = SQLAlchemy()
migrate = Migrate()
login_manager = LoginManager()

@login_manager.unauthorized_handler
def unauthorized_callback():
    return jsonify({'error': 'Authentication required. Please log in.'}), 401

def create_app(config_name='development'):
    app = Flask(__name__)
    app.config.from_object(config[config_name])

    db.init_app(app)
    migrate.init_app(app, db)
    login_manager.init_app(app)

    CORS(app, resources={r'/api/*': {'origins': app.config['FRONTEND_URL']}},
         supports_credentials=True)

    from app.routes.auth import auth_bp
    from app.routes.employees import employees_bp
    from app.routes.departments import departments_bp
    from app.routes.quality import quality_bp
    from app.routes.audit import audit_bp
    from app.routes.reports import reports_bp
    from app.routes.settings import settings_bp
    from app.routes.validate import validate_bp
    from app.routes.tqm import tqm_bp

    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(employees_bp, url_prefix='/api/employees')
    app.register_blueprint(departments_bp, url_prefix='/api/departments')
    app.register_blueprint(quality_bp, url_prefix='/api/quality')
    app.register_blueprint(audit_bp, url_prefix='/api/audit')
    app.register_blueprint(reports_bp, url_prefix='/api/reports')
    app.register_blueprint(settings_bp, url_prefix='/api/settings')
    app.register_blueprint(validate_bp, url_prefix='/api/validate')
    app.register_blueprint(tqm_bp, url_prefix='/api/tqm')

    return app

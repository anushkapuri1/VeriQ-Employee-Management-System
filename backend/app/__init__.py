import os
import re
from urllib.parse import urlparse
from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_login import LoginManager
from flask_migrate import Migrate
from werkzeug.middleware.proxy_fix import ProxyFix
from config import config_by_name
from app.models.base import db
from app.models.user import User
from app.routes import register_blueprints

migrate = Migrate()
login_manager = LoginManager()

def create_app(config_name=None):
    if not config_name:
        config_name = os.environ.get('FLASK_ENV', 'development')

    app = Flask(__name__)
    app.config.from_object(config_by_name.get(config_name, config_by_name['default']))

    if config_name == 'production' and not (app.config.get('SQLALCHEMY_DATABASE_URI') or '').startswith('postgresql'):
        raise RuntimeError('Production deployment requires a valid PostgreSQL DATABASE_URL.')

    # Honor reverse-proxy HTTPS headers on Render / load balancers
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)

    upload_dir = app.config.get('UPLOAD_FOLDER') or os.path.join(app.instance_path, 'uploads')
    os.makedirs(upload_dir, exist_ok=True)

    # Initialize Database & Migrations
    db.init_app(app)
    migrate.init_app(app, db)

    # Initialize Flask-Login
    login_manager.init_app(app)
    login_manager.login_view = 'auth.login'
    login_manager.session_protection = 'basic'

    @login_manager.user_loader
    def load_user(user_id):
        try:
            return User.query.get(int(user_id))
        except (ValueError, TypeError):
            return None

    @login_manager.unauthorized_handler
    def unauthorized():
        return jsonify({'error': 'Authentication required. Please log in.', 'code': 'UNAUTHORIZED'}), 401

    # Configure CORS for Vite Frontend (dev & production, including project-scoped Vercel previews)
    configured_origins = []
    vercel_slug_patterns = set()

    def _register_origin(raw_val: str):
        if not raw_val:
            return
        clean = raw_val.strip().rstrip('/')
        parsed = urlparse(clean)
        if parsed.scheme and parsed.netloc:
            clean = f"{parsed.scheme}://{parsed.netloc}"
        if clean and clean not in configured_origins:
            configured_origins.append(clean)
            host = (parsed.netloc or clean.replace('https://', '').replace('http://', '')).lower()
            if host.endswith('.vercel.app') and parsed.scheme == 'https':
                slug = host[:-len('.vercel.app')]
                # Extract base project name before preview hash if present
                base_slug = re.split(r'-[a-z0-9]{9}-[a-z0-9-]+$', slug)[0]
                if base_slug:
                    vercel_slug_patterns.add(
                        re.compile(rf"^https://{re.escape(base_slug)}(?:-[a-z0-9-]+)*\.vercel\.app$")
                    )

    for origin in (app.config.get('CORS_ALLOWED_ORIGINS') or []):
        _register_origin(origin)
    for raw_env in (os.environ.get('CORS_ALLOWED_ORIGINS') or '').split(','):
        if raw_env.strip():
            _register_origin(raw_env)
    for candidate in (
        app.config.get('FRONTEND_BASE_URL'),
        app.config.get('FRONTEND_URL'),
        os.environ.get('FRONTEND_BASE_URL'),
        os.environ.get('FRONTEND_URL'),
    ):
        _register_origin(candidate)

    configured_origins.extend(vercel_slug_patterns)

    if config_name != 'production':
        for dev_origin in ('http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000'):
            if dev_origin not in configured_origins:
                configured_origins.append(dev_origin)

    CORS(
        app,
        supports_credentials=True,
        origins=configured_origins,
        allow_headers=['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-ID'],
        methods=['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
    )

    # Register Blueprints
    register_blueprints(app)

    # Health Check Endpoint
    @app.route('/api/health', methods=['GET'])
    def health_check():
        db_status = "healthy"
        try:
            db.session.execute(db.text("SELECT 1"))
        except Exception as e:
            db_status = f"unhealthy: {str(e)}"

        return jsonify({
            'status': 'healthy' if db_status == "healthy" else "degraded",
            'service': 'VeriQ API',
            'version': '2.0.0',
            'database': db_status
        }), (200 if db_status == "healthy" else 503)

    # Security Headers Hook
    @app.after_request
    def set_security_headers(response):
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-Frame-Options'] = 'DENY'
        response.headers['X-XSS-Protection'] = '1; mode=block'
        response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        return response

    # Centralized JSON Error Handlers
    @app.errorhandler(400)
    def bad_request(e):
        return jsonify({'error': 'Bad Request', 'message': str(e)}), 400

    @app.errorhandler(403)
    def forbidden(e):
        return jsonify({'error': 'Forbidden', 'message': 'Access denied.'}), 403

    @app.errorhandler(404)
    def not_found(e):
        return jsonify({'error': 'Not Found', 'message': 'The requested resource could not be found.'}), 404

    @app.errorhandler(409)
    def conflict(e):
        return jsonify({'error': 'Conflict', 'message': str(e)}), 409

    @app.errorhandler(500)
    def internal_server_error(e):
        return jsonify({'error': 'Internal Server Error', 'message': 'An unexpected error occurred.'}), 500

    return app

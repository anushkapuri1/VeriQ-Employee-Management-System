import os
import socket
from datetime import timedelta
from dotenv import load_dotenv

basedir = os.path.abspath(os.path.dirname(__file__))
load_dotenv(os.path.join(basedir, '.env'), override=False)

def get_database_uri():
    raw_db_url = os.environ.get('DATABASE_URL', '')
    if raw_db_url and ('postgres://' in raw_db_url or 'postgresql://' in raw_db_url):
        if raw_db_url.startswith('postgres://'):
            return raw_db_url.replace('postgres://', 'postgresql+psycopg2://', 1)
        elif raw_db_url.startswith('postgresql://') and not raw_db_url.startswith('postgresql+psycopg2://'):
            return raw_db_url.replace('postgresql://', 'postgresql+psycopg2://', 1)
        return raw_db_url

    sqlite_db_path = os.path.join(basedir, 'instance', 'veriq.db').replace('\\', '/')
    return f"sqlite:///{sqlite_db_path}"

class Config:
    """Base application configuration."""
    SECRET_KEY = os.environ.get('SECRET_KEY', 'veriq-sec-key-production-ready-2026')
    
    SQLALCHEMY_DATABASE_URI = get_database_uri()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # Session & Security
    PERMANENT_SESSION_LIFETIME = timedelta(days=7)
    SESSION_COOKIE_HTTPONLY = os.environ.get('SESSION_COOKIE_HTTPONLY', 'True').lower() in ('true', '1')
    SESSION_COOKIE_SAMESITE = os.environ.get('SESSION_COOKIE_SAMESITE', 'Lax')
    SESSION_COOKIE_SECURE = os.environ.get('SESSION_COOKIE_SECURE', 'False').lower() in ('true', '1')
    REMEMBER_COOKIE_HTTPONLY = True
    REMEMBER_COOKIE_SAMESITE = SESSION_COOKIE_SAMESITE
    REMEMBER_COOKIE_SECURE = SESSION_COOKIE_SECURE
    WTF_CSRF_ENABLED = os.environ.get('WTF_CSRF_ENABLED', 'False').lower() in ('true', '1')

    # URLs & CORS
    FRONTEND_BASE_URL = os.environ.get('FRONTEND_BASE_URL') or os.environ.get('FRONTEND_URL') or 'http://localhost:5173'
    FRONTEND_URL = FRONTEND_BASE_URL
    BACKEND_BASE_URL = os.environ.get('BACKEND_BASE_URL', 'http://localhost:5000')
    CORS_ALLOWED_ORIGINS = [
        o.strip().rstrip('/')
        for o in os.environ.get('CORS_ALLOWED_ORIGINS', '').split(',')
        if o.strip()
    ]

    # File Uploads
    UPLOAD_FOLDER = os.environ.get('UPLOAD_FOLDER') or os.path.join(basedir, 'instance', 'uploads')
    MAX_CONTENT_LENGTH = 10 * 1024 * 1024  # 10 MB upload ceiling

    # Email / SMTP / Transactional Providers (supports both SMTP_* and MAIL_* env vars)
    EMAIL_PROVIDER = os.environ.get('EMAIL_PROVIDER', 'auto').lower()
    SMTP_HOST = os.environ.get('SMTP_HOST') or os.environ.get('MAIL_SERVER')
    SMTP_PORT = int(os.environ.get('SMTP_PORT') or os.environ.get('MAIL_PORT') or 587)
    SMTP_USERNAME = os.environ.get('SMTP_USERNAME') or os.environ.get('MAIL_USERNAME')
    SMTP_PASSWORD = os.environ.get('SMTP_PASSWORD') or os.environ.get('MAIL_PASSWORD')
    MAIL_FROM = (
        os.environ.get('MAIL_FROM')
        or os.environ.get('MAIL_DEFAULT_SENDER')
        or os.environ.get('SMTP_USERNAME')
        or os.environ.get('MAIL_USERNAME')
        or 'no-reply@veriq.io'
    )
    SMTP_USE_TLS = os.environ.get('SMTP_USE_TLS', 'True').lower() in ('true', '1')
    BREVO_API_KEY = os.environ.get('BREVO_API_KEY')
    RESEND_API_KEY = os.environ.get('RESEND_API_KEY')
    SENDGRID_API_KEY = os.environ.get('SENDGRID_API_KEY')

    # Phone / OTP
    OTP_PROVIDER = os.environ.get('OTP_PROVIDER', 'dev_mock')
    OTP_API_KEY = os.environ.get('OTP_API_KEY')
    OTP_API_SECRET = os.environ.get('OTP_API_SECRET')
    OTP_FROM_NUMBER = os.environ.get('OTP_FROM_NUMBER')


class DevelopmentConfig(Config):
    DEBUG = True
    TESTING = False


class TestingConfig(Config):
    DEBUG = False
    TESTING = True
    _test_url = os.environ.get('TEST_DATABASE_URL', 'postgresql+psycopg2://postgres@localhost:5432/veriq_test')
    if _test_url.startswith('postgres://'):
        _test_url = _test_url.replace('postgres://', 'postgresql+psycopg2://', 1)
    elif _test_url.startswith('postgresql://') and not _test_url.startswith('postgresql+psycopg2://'):
        _test_url = _test_url.replace('postgresql://', 'postgresql+psycopg2://', 1)
    SQLALCHEMY_DATABASE_URI = _test_url


class ProductionConfig(Config):
    DEBUG = False
    TESTING = False
    _prod_db_url = get_database_uri()
    if 'sqlite' in _prod_db_url:
        _prod_db_url = None
    SQLALCHEMY_DATABASE_URI = _prod_db_url or os.environ.get('DATABASE_URL', '')

    # Enforce cross-site HTTPS cookie policy cleanly between Vercel frontend and Render backend
    SESSION_COOKIE_SECURE = os.environ.get('SESSION_COOKIE_SECURE', 'True').lower() in ('true', '1')
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = os.environ.get('SESSION_COOKIE_SAMESITE', 'None')
    REMEMBER_COOKIE_SECURE = SESSION_COOKIE_SECURE
    REMEMBER_COOKIE_HTTPONLY = True
    REMEMBER_COOKIE_SAMESITE = SESSION_COOKIE_SAMESITE

config_by_name = {
    'development': DevelopmentConfig,
    'testing': TestingConfig,
    'production': ProductionConfig,
    'default': DevelopmentConfig,
}

config = config_by_name

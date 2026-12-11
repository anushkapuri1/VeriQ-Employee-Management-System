import os
import socket
from datetime import timedelta
from dotenv import load_dotenv

basedir = os.path.abspath(os.path.dirname(__file__))
load_dotenv(os.path.join(basedir, '.env'), override=True)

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
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = 'Lax'
    WTF_CSRF_ENABLED = os.environ.get('WTF_CSRF_ENABLED', 'False').lower() in ('true', '1')

    # URLs
    FRONTEND_BASE_URL = os.environ.get('FRONTEND_BASE_URL', 'http://localhost:5173')
    BACKEND_BASE_URL = os.environ.get('BACKEND_BASE_URL', 'http://localhost:5000')

    # Email / SMTP
    SMTP_HOST = os.environ.get('SMTP_HOST')
    SMTP_PORT = int(os.environ.get('SMTP_PORT', 587))
    SMTP_USERNAME = os.environ.get('SMTP_USERNAME')
    SMTP_PASSWORD = os.environ.get('SMTP_PASSWORD')
    MAIL_FROM = os.environ.get('MAIL_FROM', 'no-reply@veriq.io')
    SMTP_USE_TLS = os.environ.get('SMTP_USE_TLS', 'True').lower() in ('true', '1')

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

config_by_name = {
    'development': DevelopmentConfig,
    'testing': TestingConfig,
    'production': ProductionConfig,
    'default': DevelopmentConfig,
}

config = config_by_name

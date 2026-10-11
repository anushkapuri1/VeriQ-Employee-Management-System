import pytest
from app import create_app, db as _db
from app.models.user import User
from app.models.department import Department

@pytest.fixture(scope='session')
def app():
    """Create and configure an application instance for the test session."""
    application = create_app('testing')
    ctx = application.app_context()
    ctx.push()
    _db.create_all()

    # Seed test administrator
    if not User.query.filter_by(email='admin@veriq.test').first():
        u = User(email='admin@veriq.test', full_name='Test Admin', role='admin', is_active=True)
        u.set_password('Admin@123')
        _db.session.add(u)

    # Seed default test department
    if not Department.query.filter_by(name='Engineering').first():
        d = Department(name='Engineering', code='ENG', is_active=True)
        _db.session.add(d)

    _db.session.commit()

    yield application

    _db.session.remove()
    _db.drop_all()
    ctx.pop()

@pytest.fixture(scope='function')
def client(app):
    """Fresh unauthenticated test client."""
    return app.test_client()

@pytest.fixture(scope='function')
def auth_client(app):
    """Fresh authenticated admin test client."""
    c = app.test_client()
    c.post('/api/auth/login', json={
        'email': 'admin@veriq.test',
        'password': 'Admin@123'
    })
    return c

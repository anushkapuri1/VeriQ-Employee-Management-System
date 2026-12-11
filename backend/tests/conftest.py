import os
import sys
import pytest

# Ensure backend root is on Python path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from app.models.base import db
from app.models.enums import UserRole, CompanyStatus
from app.models.company import Company, CompanyMembership
from app.models.user import User
from app.services.validation_engine import ValidationEngine

@pytest.fixture(scope='session')
def app():
    """Create testing Flask application strictly targeting the isolated test database."""
    test_app = create_app('testing')
    with test_app.app_context():
        db_name = db.engine.url.database or ''
        if not db_name.endswith('_test'):
            raise RuntimeError(f"Safety guard: refusing to run destructive tests on non-test database '{db_name}'!")
        db.drop_all()
        db.create_all()
        ValidationEngine.seed_default_rules()
        yield test_app
        db.session.remove()
        db.drop_all()

@pytest.fixture(scope='function')
def client(app):
    """Test client with isolated database transaction."""
    with app.app_context():
        # Clear data before each test
        meta = db.metadata
        for table in reversed(meta.sorted_tables):
            if table.name != 'validation_rules':
                db.session.execute(table.delete())
        db.session.commit()
        ValidationEngine.seed_default_rules()
        with app.test_client() as test_client:
            yield test_client

@pytest.fixture
def company_admin(app):
    """Creates a test Company and an authenticated Company Admin user."""
    company = Company(
        name="Acme Corp",
        legal_name="Acme Corporation Inc.",
        status=CompanyStatus.VERIFIED.value,
        country="US"
    )
    db.session.add(company)
    db.session.flush()

    user = User(
        email="admin@acme.com",
        full_name="Alice Admin",
        role=UserRole.COMPANY_ADMIN.value,
        is_email_verified=True,
        is_active=True
    )
    user.set_password("AdminPass123!")
    db.session.add(user)
    db.session.flush()

    membership = CompanyMembership(
        user_id=user.id,
        company_id=company.id,
        role=UserRole.COMPANY_ADMIN.value,
        is_active=True
    )
    db.session.add(membership)
    db.session.commit()
    return user, company

@pytest.fixture
def hr_manager(app, company_admin):
    """Creates an HR Manager user in the same company."""
    _, company = company_admin
    user = User(
        email="hr@acme.com",
        full_name="Bob HR",
        role=UserRole.HR_MANAGER.value,
        is_email_verified=True,
        is_active=True
    )
    user.set_password("HrPass123!")
    db.session.add(user)
    db.session.flush()

    membership = CompanyMembership(
        user_id=user.id,
        company_id=company.id,
        role=UserRole.HR_MANAGER.value,
        is_active=True
    )
    db.session.add(membership)
    db.session.commit()
    return user, company

@pytest.fixture
def employee_user(app, company_admin):
    """Creates an Employee user in the company."""
    _, company = company_admin
    user = User(
        email="charlie@acme.com",
        full_name="Charlie Employee",
        role=UserRole.EMPLOYEE.value,
        is_email_verified=True,
        is_active=True
    )
    user.set_password("EmpPass123!")
    db.session.add(user)
    db.session.flush()

    membership = CompanyMembership(
        user_id=user.id,
        company_id=company.id,
        role=UserRole.EMPLOYEE.value,
        is_active=True
    )
    db.session.add(membership)
    db.session.commit()
    return user, company

import pytest
from app import db
from app.models.user import User
from app.models.employee import Employee
from app.models.department import Department
from create_admin import create_admin
from werkzeug.security import check_password_hash

# 1. Empty login form
def test_case_1_empty_login_form(client):
    response = client.post('/api/auth/login', json={})
    assert response.status_code == 400
    assert 'error' in response.get_json()

    response2 = client.post('/api/auth/login', json={'email': '', 'password': ''})
    assert response2.status_code == 400
    assert 'error' in response2.get_json()

# 2. Invalid email format
def test_case_2_invalid_email_format(client):
    response = client.post('/api/auth/register', json={
        'full_name': 'Valid Name',
        'email': 'not-an-email-format',
        'password': 'SecurePassword@123',
        'confirm_password': 'SecurePassword@123'
    })
    assert response.status_code == 422
    data = response.get_json()
    assert 'email' in data.get('errors', {}) or 'error' in data

# 3. Unregistered email
def test_case_3_unregistered_email(client):
    response = client.post('/api/auth/login', json={
        'email': 'doesnotexist@nowhere.test',
        'password': 'SecurePassword@123'
    })
    assert response.status_code == 401
    # Generic error avoids email enumeration
    assert response.get_json()['error'] == 'Invalid email or password.'

# 4. Incorrect password
def test_case_4_incorrect_password(client):
    response = client.post('/api/auth/login', json={
        'email': 'admin@veriq.test',
        'password': 'WrongPassword123!'
    })
    assert response.status_code == 401
    assert response.get_json()['error'] == 'Invalid email or password.'

# 5. Correct registered credentials
def test_case_5_correct_registered_credentials(client):
    reg_email = 'verified.user@veriq.test'
    reg_pass = 'StrongPassword@2026'

    # Register
    reg_resp = client.post('/api/auth/register', json={
        'full_name': 'Verified Tester',
        'email': reg_email,
        'password': reg_pass,
        'confirm_password': reg_pass
    })
    assert reg_resp.status_code == 201

    # Logout to test explicit login
    client.post('/api/auth/logout')

    # Login
    login_resp = client.post('/api/auth/login', json={
        'email': reg_email,
        'password': reg_pass
    })
    assert login_resp.status_code == 200
    data = login_resp.get_json()
    assert 'user' in data
    assert data['user']['email'] == reg_email
    assert data['user']['full_name'] == 'Verified Tester'

# 6. Duplicate registration
def test_case_6_duplicate_registration(client):
    dup_email = 'duplicate.test@veriq.test'
    pwd = 'TestPassword@123'

    # First registration
    res1 = client.post('/api/auth/register', json={
        'full_name': 'First User',
        'email': dup_email,
        'password': pwd,
        'confirm_password': pwd
    })
    assert res1.status_code == 201

    # Second registration with uppercase variations
    res2 = client.post('/api/auth/register', json={
        'full_name': 'Second User',
        'email': dup_email.upper(),
        'password': pwd,
        'confirm_password': pwd
    })
    assert res2.status_code == 409
    assert 'already exists' in res2.get_json()['error'].lower()

# 7. Password hashing in the database
def test_case_7_password_hashing_in_database(client, app):
    hash_email = 'hashing.audit@veriq.test'
    raw_pass = 'UnhashedSecret@99'

    client.post('/api/auth/register', json={
        'full_name': 'Hash Verification User',
        'email': hash_email,
        'password': raw_pass,
        'confirm_password': raw_pass
    })

    with app.app_context():
        user = User.query.filter_by(email=hash_email).first()
        assert user is not None
        # Must not be plain text
        assert user.password_hash != raw_pass
        # Must use standard Werkzeug salt / hash prefix (scrypt: or pbkdf2:)
        assert user.password_hash.startswith(('scrypt:', 'pbkdf2:'))
        # Must verify correctly with check_password_hash
        assert check_password_hash(user.password_hash, raw_pass)
        assert not check_password_hash(user.password_hash, 'WrongSecret')
        # to_dict must NEVER expose password_hash
        user_dict = user.to_dict()
        assert 'password_hash' not in user_dict
        assert 'password' not in user_dict

# 8. Session persistence after refresh
def test_case_8_session_persistence_after_refresh(client):
    session_email = 'session.test@veriq.test'
    pwd = 'SessionPassword@2026'

    client.post('/api/auth/register', json={
        'full_name': 'Session User',
        'email': session_email,
        'password': pwd,
        'confirm_password': pwd
    })

    # Simulating page refresh / subsequent authenticated call
    me_resp = client.get('/api/auth/me')
    assert me_resp.status_code == 200
    assert me_resp.get_json()['user']['email'] == session_email

# 9. Successful logout
def test_case_9_successful_logout(client):
    logout_email = 'logout.test@veriq.test'
    pwd = 'LogoutPassword@2026'

    client.post('/api/auth/register', json={
        'full_name': 'Logout User',
        'email': logout_email,
        'password': pwd,
        'confirm_password': pwd
    })

    # Logout
    logout_resp = client.post('/api/auth/logout')
    assert logout_resp.status_code == 200

    # Subsquent me call must be rejected
    after_me = client.get('/api/auth/me')
    assert after_me.status_code == 401

# 10. Accessing protected APIs without authentication
def test_case_10_accessing_protected_apis_without_authentication(client):
    client.post('/api/auth/logout')  # ensure unauthenticated

    protected_endpoints = [
        ('/api/employees', 'GET'),
        ('/api/departments', 'GET'),
        ('/api/quality/scores', 'GET'),
        ('/api/tqm/overview', 'GET'),
        ('/api/audit/logs', 'GET'),
        ('/api/reports/summary', 'GET'),
        ('/api/settings', 'GET'),
    ]

    for endpoint, method in protected_endpoints:
        if method == 'GET':
            resp = client.get(endpoint)
        else:
            resp = client.post(endpoint, json={})
        assert resp.status_code == 401, f"Endpoint {endpoint} allowed unauthenticated access with status {resp.status_code}"

# 11. Attempting to register as an administrator
def test_case_11_attempting_to_register_as_administrator(client, app):
    exploit_email = 'privilege.escalate@veriq.test'
    pwd = 'EscalationPassword@123'

    # Attempt to inject admin role
    res = client.post('/api/auth/register', json={
        'full_name': 'Infiltrator',
        'email': exploit_email,
        'password': pwd,
        'confirm_password': pwd,
        'role': 'admin'
    })
    assert res.status_code == 201

    with app.app_context():
        user = User.query.filter_by(email=exploit_email).first()
        assert user is not None
        # Public self-registration MUST strictly assign 'viewer', NEVER 'admin'
        assert user.role == 'viewer'
        assert not user.is_admin

# 12. Creating the first administrator through the secure command
def test_case_12_creating_admin_through_secure_command(app):
    admin_email = 'cli.admin@veriq.test'
    admin_pass = 'SuperSecureCliAdmin@2026'

    # Create admin via secure CLI function
    success = create_admin(
        name='CLI Executive Admin',
        email=admin_email,
        password=admin_pass,
        force=True,
        app_instance=app
    )
    assert success is True

    with app.app_context():
        user = User.query.filter_by(email=admin_email).first()
        assert user is not None
        assert user.role == 'admin'
        assert user.is_admin
        assert check_password_hash(user.password_hash, admin_pass)

    # Refuse duplicate administrator with same email
    second_try = create_admin(
        name='CLI Executive Duplicate',
        email=admin_email,
        password=admin_pass,
        force=True,
        app_instance=app
    )
    assert second_try is False

# 13. Existing employee data remaining intact
def test_case_13_existing_employee_data_intact(auth_client, app):
    with app.app_context():
        # Verify database tables and employee count
        dept = Department.query.first()
        assert dept is not None

        # Create or verify employee record
        emp = Employee.query.filter_by(email='integrity.test@veriq.test').first()
        if not emp:
            from datetime import date
            emp = Employee(
                employee_id='VRQ-99999',
                full_name='Integrity Verification Officer',
                email='integrity.test@veriq.test',
                phone='9876543210',
                department_id=dept.id,
                designation='Integrity Inspector',
                joining_date=date(2023, 1, 1),
                salary=75000,
                status='Active'
            )
            db.session.add(emp)
            db.session.commit()

        # Query via authenticated endpoint
        resp = auth_client.get('/api/employees?search=Integrity')
        assert resp.status_code == 200
        data = resp.get_json()
        assert any(e['email'] == 'integrity.test@veriq.test' for e in data['employees'])

# 14. Role-based access control enforcement (Viewer role cannot mutate or delete)
def test_case_14_rbac_viewer_restricted_actions(client, app):
    viewer_email = 'viewer.rbac@veriq.test'
    pwd = 'ViewerPassword@123'

    # Register viewer
    client.post('/api/auth/register', json={
        'full_name': 'RBAC Viewer',
        'email': viewer_email,
        'password': pwd,
        'confirm_password': pwd
    })

    # Viewer attempts to delete an employee -> 403 Forbidden
    res_del = client.delete('/api/employees/1')
    assert res_del.status_code == 403

    # Viewer attempts to create a department -> 403 Forbidden
    res_dept = client.post('/api/departments', json={'name': 'Hacked Dept', 'code': 'HCK'})
    assert res_dept.status_code == 403

    # Viewer attempts to update system settings -> 403 Forbidden
    res_set = client.put('/api/settings', json={'validation_rules': {}})
    assert res_set.status_code == 403

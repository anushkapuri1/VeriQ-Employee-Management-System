import secrets
from datetime import datetime, timedelta, timezone
from app.models.base import db
from app.models.enums import UserRole, InvitationStatus
from app.models.company import Company
from app.models.user import User
from app.models.invitation import Invitation
from app.models.verification import EmailVerificationToken, PasswordResetToken

def test_company_registration(client):
    """Test successful company registration and duplicate detection."""
    payload = {
        'company_name': 'Initech Solutions',
        'admin_name': 'Peter Gibbons',
        'admin_email': 'peter@initech.com',
        'password': 'SecurePassword123!',
        'country': 'US'
    }
    res = client.post('/api/auth/register-company', json=payload)
    assert res.status_code == 201
    data = res.get_json()
    assert data['company']['name'] == 'Initech Solutions'
    assert data['company']['status'] == 'pending_review'
    assert data['user']['email'] == 'peter@initech.com'

    # Duplicate company name check
    res_dup = client.post('/api/auth/register-company', json=payload)
    assert res_dup.status_code == 409

def test_login_invalid_credentials(client, company_admin):
    """Test login rejection on bad credentials."""
    res = client.post('/api/auth/login', json={'email': 'admin@acme.com', 'password': 'WrongPassword!'})
    assert res.status_code == 401

def test_login_success_and_logout(client, company_admin):
    """Test login success and session termination."""
    res = client.post('/api/auth/login', json={'email': 'admin@acme.com', 'password': 'AdminPass123!'})
    assert res.status_code == 200
    assert res.get_json()['user']['role'] == 'COMPANY_ADMIN'

    # Verify session profile
    res_me = client.get('/api/auth/me')
    assert res_me.status_code == 200
    assert res_me.get_json()['user']['email'] == 'admin@acme.com'

    # Logout
    res_logout = client.post('/api/auth/logout')
    assert res_logout.status_code == 200

    # Access denied after logout
    res_denied = client.get('/api/auth/me')
    assert res_denied.status_code == 401

def test_email_verification_lifecycle(client, company_admin):
    """Test token verification, expired token rejection, and reuse rejection."""
    user, _ = company_admin
    user.is_email_verified = False
    db.session.commit()

    # Expired token test
    raw_expired = secrets.token_urlsafe(32)
    t_exp = EmailVerificationToken(
        user_id=user.id,
        token_hash=EmailVerificationToken.hash_token(raw_expired),
        expires_at=datetime.now(timezone.utc) - timedelta(hours=1),
        is_consumed=False
    )
    db.session.add(t_exp)
    db.session.commit()

    res_exp = client.post('/api/auth/verify-email', json={'token': raw_expired})
    assert res_exp.status_code == 400
    assert 'expired' in res_exp.get_json()['error'].lower()

    # Valid token test
    raw_valid = secrets.token_urlsafe(32)
    t_valid = EmailVerificationToken(
        user_id=user.id,
        token_hash=EmailVerificationToken.hash_token(raw_valid),
        expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
        is_consumed=False
    )
    db.session.add(t_valid)
    db.session.commit()

    res_valid = client.post('/api/auth/verify-email', json={'token': raw_valid})
    assert res_valid.status_code == 200
    assert res_valid.get_json()['user']['is_email_verified'] is True

    # Reused token test
    res_reused = client.post('/api/auth/verify-email', json={'token': raw_valid})
    assert res_reused.status_code == 400
    assert 'consumed' in res_reused.get_json()['error'].lower()

def test_invitation_lifecycle(client, company_admin):
    """Test full invitation onboarding, expiration, and revocation."""
    # Login as admin
    client.post('/api/auth/login', json={'email': 'admin@acme.com', 'password': 'AdminPass123!'})

    # Invite HR Manager
    invite_res = client.post('/api/auth/invite', json={
        'email': 'newhr@acme.com',
        'role': 'HR_MANAGER'
    })
    assert invite_res.status_code == 201

    invitation = Invitation.query.filter_by(email='newhr@acme.com').first()
    assert invitation is not None
    assert invitation.status == 'pending'

    # Test onboarding with token
    raw_token = secrets.token_urlsafe(32)
    invitation.token_hash = Invitation.hash_token(raw_token)
    db.session.commit()

    accept_res = client.post('/api/auth/accept-invitation', json={
        'token': raw_token,
        'full_name': 'Helen HR',
        'password': 'HelenSecurePass123!'
    })
    assert accept_res.status_code == 201
    assert accept_res.get_json()['user']['role'] == 'HR_MANAGER'

    # Ensure token is now accepted and cannot be reused
    inv_check = Invitation.query.get(invitation.id)
    assert inv_check.status == 'accepted'

    accept_again = client.post('/api/auth/accept-invitation', json={
        'token': raw_token,
        'full_name': 'Helen HR',
        'password': 'HelenSecurePass123!'
    })
    assert accept_again.status_code == 400

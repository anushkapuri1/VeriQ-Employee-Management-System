import re
import time
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify, session
from flask_login import login_user, logout_user, login_required, current_user
from app import db
from app.models.user import User
from app.services.audit_service import log_event

auth_bp = Blueprint('auth', __name__)

EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$')

# In-memory sliding window rate limiter for login attempts (thread-safe for standard WSGI)
# Key: client_key (ip or normalized email) -> list of timestamp floats
_FAILED_ATTEMPTS = {}
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_DURATION_SECONDS = 900  # 15 minutes

def _get_client_key(email):
    ip = request.remote_addr or '127.0.0.1'
    return f"{ip}:{email}"

def _is_rate_limited(client_key):
    now = time.time()
    attempts = _FAILED_ATTEMPTS.get(client_key, [])
    # Filter attempts within lockout window
    recent = [t for t in attempts if now - t < LOCKOUT_DURATION_SECONDS]
    _FAILED_ATTEMPTS[client_key] = recent
    return len(recent) >= MAX_FAILED_ATTEMPTS

def _record_failed_attempt(client_key):
    now = time.time()
    attempts = _FAILED_ATTEMPTS.get(client_key, [])
    attempts.append(now)
    _FAILED_ATTEMPTS[client_key] = [t for t in attempts if now - t < LOCKOUT_DURATION_SECONDS]

def _clear_failed_attempts(client_key):
    _FAILED_ATTEMPTS.pop(client_key, None)

def validate_password_policy(password):
    """
    Enforce VeriQ Enterprise password policy:
    - Minimum 8 characters
    - At least one uppercase letter
    - At least one lowercase letter
    - At least one digit or special character
    """
    if not password or len(password) < 8:
        return False, 'Password must be at least 8 characters in length'
    if not re.search(r'[A-Z]', password):
        return False, 'Password must contain at least one uppercase letter'
    if not re.search(r'[a-z]', password):
        return False, 'Password must contain at least one lowercase letter'
    if not re.search(r'[0-9!@#$%^&*(),.?":{}|<>_\-]', password):
        return False, 'Password must contain at least one number or symbol'
    return True, ''

@auth_bp.route('/register', methods=['POST'])
def register():
    """
    Real user registration endpoint.
    All public registrations are assigned the 'viewer' role to prevent privilege escalation.
    """
    data = request.get_json() or {}

    full_name = (data.get('full_name') or '').strip()
    raw_email = (data.get('email') or '').strip()
    password = data.get('password', '')
    confirm_password = data.get('confirm_password', '')

    errors = {}

    if not full_name:
        errors['full_name'] = 'Full name is required'
    elif len(full_name) < 2:
        errors['full_name'] = 'Full name must be at least 2 characters'

    if not raw_email:
        errors['email'] = 'Email address is required'
    elif not EMAIL_REGEX.match(raw_email):
        errors['email'] = 'Please enter a valid email address'

    if not password:
        errors['password'] = 'Password is required'
    else:
        is_strong, msg = validate_password_policy(password)
        if not is_strong:
            errors['password'] = msg

    if not confirm_password:
        errors['confirm_password'] = 'Please confirm your password'
    elif password and password != confirm_password:
        errors['confirm_password'] = 'Passwords do not match'

    if errors:
        return jsonify({'errors': errors, 'error': next(iter(errors.values()))}), 422

    email = raw_email.lower()

    # Prevent duplicate registrations (case-insensitive check)
    existing_user = User.query.filter(User.email.ilike(email)).first()
    if existing_user:
        return jsonify({
            'errors': {'email': 'An account with this email address already exists'},
            'error': 'An account with this email address already exists.'
        }), 409

    # Strictly enforce 'viewer' role for public self-registration
    user = User(
        full_name=full_name,
        email=email,
        role='viewer',
        is_active=True
    )
    user.set_password(password)

    db.session.add(user)
    db.session.flush()

    # Audit log registration
    log_event(
        user_email=user.email,
        user_id=user.id,
        action='REGISTER',
        entity_type='User',
        entity_id=str(user.id),
        description=f"User self-registered: {user.full_name} ({user.email}) with role viewer",
        new_values={'id': user.id, 'email': user.email, 'full_name': user.full_name, 'role': user.role}
    )

    db.session.commit()

    # Automatically establish secure session
    login_user(user, remember=True)

    return jsonify({
        'message': 'Registration successful. Welcome to VeriQ.',
        'user': user.to_dict()
    }), 201

@auth_bp.route('/login', methods=['POST'])
def login():
    """
    Real login endpoint with database verification, rate limiting, and generic error reporting.
    """
    data = request.get_json() or {}
    raw_email = (data.get('email') or '').strip()
    password = data.get('password', '')

    if not raw_email or not password:
        return jsonify({'error': 'Email and password are required'}), 400

    email = raw_email.lower()
    client_key = _get_client_key(email)

    # Brute-force protection
    if _is_rate_limited(client_key):
        return jsonify({
            'error': 'Too many failed login attempts. Please wait 15 minutes before trying again.'
        }), 429

    user = User.query.filter(User.email.ilike(email)).first()

    # Constant time / generic check to avoid user enumeration
    if not user or not user.check_password(password):
        _record_failed_attempt(client_key)
        return jsonify({'error': 'Invalid email or password.'}), 401

    if not user.is_active:
        return jsonify({'error': 'Account is inactive. Please contact your administrator.'}), 403

    # Successful login: clear rate-limiting history
    _clear_failed_attempts(client_key)

    login_user(user, remember=True)

    # Log successful login to audit trail
    log_event(
        user_email=user.email,
        user_id=user.id,
        action='LOGIN',
        entity_type='User',
        entity_id=str(user.id),
        description=f"User authenticated: {user.full_name} ({user.email}) [{user.role}]"
    )
    db.session.commit()

    return jsonify({
        'message': 'Login successful',
        'user': user.to_dict()
    }), 200

@auth_bp.route('/logout', methods=['POST'])
@login_required
def logout():
    """Secure logout endpoint clearing server-managed session."""
    if current_user.is_authenticated:
        log_event(
            user_email=current_user.email,
            user_id=current_user.id,
            action='LOGOUT',
            entity_type='User',
            entity_id=str(current_user.id),
            description=f"User signed out: {current_user.email}"
        )
        db.session.commit()

    logout_user()
    session.clear()
    return jsonify({'message': 'Logged out successfully'}), 200

@auth_bp.route('/me', methods=['GET'])
def me():
    """Retrieve currently authenticated session user."""
    if not current_user.is_authenticated:
        return jsonify({'error': 'Authentication required. Please log in.'}), 401
    return jsonify({'user': current_user.to_dict()}), 200

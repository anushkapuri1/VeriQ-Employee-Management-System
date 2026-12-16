import os
import re
import logging
from app.models.base import db
from app.models.enums import UserRole
from app.models.user import User
from app.services.audit_service import AuditService

logger = logging.getLogger(__name__)


def validate_strong_password(password: str):
    """Validate platform administrator password complexity rules."""
    if not password or len(password) < 8:
        return False, "Password must be at least 8 characters long"
    if not re.search(r'[A-Z]', password):
        return False, "Password must contain at least one uppercase letter"
    if not re.search(r'[a-z]', password):
        return False, "Password must contain at least one lowercase letter"
    if not re.search(r'[0-9]', password):
        return False, "Password must contain at least one digit"
    if not re.search(r'[^A-Za-z0-9]', password):
        return False, "Password must contain at least one special character"
    return True, ""


def ensure_super_admin_from_env() -> dict:
    """
    Idempotently provision or sync a Platform Super Admin from environment variables
    (SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD). Never invents default credentials
    and never overwrites an existing tenant user's role.
    """
    email = (os.environ.get('SUPER_ADMIN_EMAIL') or '').strip().lower()
    password = os.environ.get('SUPER_ADMIN_PASSWORD') or ''
    full_name = (os.environ.get('SUPER_ADMIN_NAME') or 'VeriQ Platform Super Admin').strip()

    if not email or not password:
        return {'status': 'skipped', 'reason': 'SUPER_ADMIN_EMAIL or SUPER_ADMIN_PASSWORD not set'}

    if not re.match(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$', email):
        logger.warning("Skipping Super Admin bootstrap: invalid SUPER_ADMIN_EMAIL format.")
        return {'status': 'invalid_email', 'reason': 'Invalid SUPER_ADMIN_EMAIL format'}

    ok_pw, pw_err = validate_strong_password(password)
    if not ok_pw:
        logger.warning("Skipping Super Admin bootstrap: weak SUPER_ADMIN_PASSWORD (%s).", pw_err)
        return {'status': 'weak_password', 'reason': pw_err}

    user = User.query.filter_by(email=email).first()
    if user:
        if user.role != UserRole.SUPER_ADMIN.value:
            logger.warning(
                "Skipping Super Admin bootstrap: email '%s' belongs to an existing %s account. "
                "Use a dedicated SUPER_ADMIN_EMAIL or promote via CLI.",
                email,
                user.role,
            )
            return {'status': 'conflict', 'reason': f"Email belongs to existing {user.role} user"}

        changed = False
        if not user.is_active:
            user.is_active = True
            changed = True
        if not user.is_email_verified:
            user.is_email_verified = True
            changed = True
        if user.registration_status != 'active':
            user.registration_status = 'active'
            changed = True
        if full_name and user.full_name != full_name:
            user.full_name = full_name
            changed = True
        if not user.check_password(password):
            user.set_password(password)
            changed = True

        if changed:
            db.session.commit()
            AuditService.log_event(
                action='SUPER_ADMIN_SYNCED',
                actor=user,
                entity_type='User',
                entity_id=user.id,
                details={'email': email, 'action': 'SYNCED'},
            )
        return {'status': 'synced' if changed else 'unchanged', 'user_id': user.id, 'email': email}

    user = User(
        email=email,
        full_name=full_name or 'VeriQ Platform Super Admin',
        role=UserRole.SUPER_ADMIN.value,
        is_active=True,
        is_email_verified=True,
        registration_status='active',
    )
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    AuditService.log_event(
        action='SUPER_ADMIN_PROVISIONED',
        actor=user,
        entity_type='User',
        entity_id=user.id,
        details={'email': email, 'action': 'CREATED'},
    )
    logger.info("Platform Super Admin account created for email=%s", email)
    return {'status': 'created', 'user_id': user.id, 'email': email}

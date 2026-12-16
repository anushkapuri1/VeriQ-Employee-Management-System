import secrets
from datetime import datetime, timedelta, timezone
from flask import Blueprint, request, jsonify, current_app
from flask_login import login_user, logout_user, current_user, login_required
from app.models.base import db
from app.models.enums import UserRole, CompanyStatus, RegistrationStatus, InvitationStatus, AuditOutcome
from app.models.company import Company, CompanyMembership
from app.models.user import User
from app.models.employee import Employee
from app.models.department import Department
from app.models.industry import CompanyLocation
from app.models.workforce_ops import ProjectTeam
from app.models.invitation import Invitation
from app.models.verification import EmailVerificationToken, PasswordResetToken
from app.models.registration import RegistrationRequest, CompanyApproval, IndustryDesignation
from app.services.email_service import EmailService
from app.services.phone_service import PhoneService
from app.services.audit_service import AuditService
from app.services.platform_activity_service import PlatformActivityService
from app.services.industry_engine import IndustryEngine
from app.services.registration_service import (
    RegistrationService, COMMON_ROLE_CHOICES, ALLOWED_EMPLOYMENT_TYPES, extract_invitation_token
)
from app.utils.decorators import auth_required, company_admin_required, hr_manager_required
from app.utils.rate_limit import rate_limit
from app.utils.sanitization import normalize_email

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')


@auth_bp.route('/registration-catalog', methods=['GET'])
def registration_catalog():
    """Public read-only catalog of roles, industries, and suggested designations for the Universal Registration Page."""
    return jsonify({
        'roles': COMMON_ROLE_CHOICES,
        'industries': IndustryEngine.get_registration_catalog(),
        'company_sizes': [
            {'key': '1-10', 'label': '1–10 employees'},
            {'key': '11-50', 'label': '11–50 employees'},
            {'key': '51-200', 'label': '51–200 employees'},
            {'key': '201-500', 'label': '201–500 employees'},
            {'key': '501-2000', 'label': '501–2000 employees'},
            {'key': '2000+', 'label': '2000+ employees'},
            {'key': 'custom', 'label': 'Custom Employee Count'},
        ],
        'employment_types': [
            {'key': 'full_time', 'label': 'Full-Time'},
            {'key': 'part_time', 'label': 'Part-Time'},
            {'key': 'contract', 'label': 'Contract'},
            {'key': 'intern', 'label': 'Intern'},
        ],
    }), 200


@auth_bp.route('/validate-email', methods=['GET'])
@rate_limit(max_requests=60, window_seconds=300, scope='validate_email')
def validate_email_domain():
    """Live endpoint checking email syntax, disposable blocklist, and DNS MX records."""
    email = normalize_email(request.args.get('email'))
    res = EmailService.verify_email_domain(email, check_dns=True)
    status = 200 if res.get('valid') else 400
    if not res.get('valid'):
        return jsonify({**res, 'error': res.get('message')}), status
    return jsonify(res), 200


@auth_bp.route('/register-universal', methods=['POST'])
@rate_limit(max_requests=20, window_seconds=300, scope='register_universal')
def register_universal():
    """Single universal account registration entry point for all eligible stakeholders and industries."""
    data = request.get_json() or {}
    client_ip = (request.headers.get('X-Forwarded-For') or request.remote_addr or '').split(',')[0].strip() or None
    payload, status_code = RegistrationService.register_universal(data, ip_address=client_ip)
    return jsonify(payload), status_code

@auth_bp.route('/register-company', methods=['POST'])
@auth_bp.route('/register/company', methods=['POST'])
def register_company():
    """
    Registers a new multi-industry company and its initial Company Administrator (and optional Owner).
    Validates company information, saves industry type & location metadata,
    generates an email verification token, and logs platform & audit events.
    """
    data = request.get_json() or {}
    company_name = (data.get('company_name') or '').strip()
    admin_name = (data.get('admin_name') or data.get('full_name') or '').strip()
    admin_email = normalize_email(data.get('admin_email') or data.get('email'))
    password = data.get('password')
    legal_name = (data.get('legal_name') or '').strip()
    registration_number = (data.get('registration_number') or '').strip()
    tax_id = (data.get('tax_id') or '').strip()
    raw_industry = (data.get('industry') or data.get('industry_type') or 'it_software').strip()
    industry = IndustryEngine.normalize_industry_key(raw_industry)
    country = (data.get('country') or 'India').strip()
    state = (data.get('state') or '').strip() or None
    city = (data.get('city') or '').strip() or None
    address = (data.get('address') or '').strip() or None
    company_size = (data.get('company_size') or '').strip() or None
    official_email = normalize_email(data.get('official_email') or data.get('company_contact_email')) or admin_email
    contact_number = (data.get('contact_number') or data.get('phone') or '').strip() or None
    owner_name = (data.get('owner_name') or admin_name).strip()
    owner_email = normalize_email(data.get('owner_email')) or admin_email
    description = (data.get('description') or '').strip() or None
    logo_url = (data.get('logo_url') or '').strip() or None
    website = (data.get('website') or data.get('company_website') or '').strip() or None

    if not company_name:
        return jsonify({'error': 'Company name is required.'}), 400
    if not admin_name:
        return jsonify({'error': 'Administrator full name is required.'}), 400
    if not admin_email or '@' not in admin_email:
        return jsonify({'error': 'A valid administrator email is required.'}), 400
    if not password or len(password) < 8:
        return jsonify({'error': 'Password must be at least 8 characters long.'}), 400

    # Duplicate check on user email
    if User.query.filter_by(email=admin_email).first():
        return jsonify({'error': 'An account with this email address already exists.'}), 409

    # Duplicate check on company name
    existing_company = Company.query.filter(db.func.lower(Company.name) == company_name.lower()).first()
    if existing_company:
        return jsonify({'error': 'A company with this name has already been registered.'}), 409

    try:
        # Create company with pending_review status (email verification recorded separately)
        company = Company(
            name=company_name,
            legal_name=legal_name or company_name,
            registration_number=registration_number or None,
            tax_id=tax_id or None,
            industry=industry,
            company_size=company_size,
            country=country,
            state=state,
            city=city,
            address=address,
            official_email=official_email,
            contact_number=contact_number,
            owner_name=owner_name,
            owner_email=owner_email,
            description=description,
            logo_url=logo_url,
            website=website,
            status=CompanyStatus.PENDING_REVIEW.value
        )
        db.session.add(company)
        db.session.flush()

        # Create admin user
        admin_user = User(
            email=admin_email,
            full_name=admin_name,
            phone=contact_number,
            role=UserRole.COMPANY_ADMIN.value,
            is_email_verified=False,
            is_active=True
        )
        admin_user.set_password(password)
        db.session.add(admin_user)
        db.session.flush()

        # Membership
        membership = CompanyMembership(
            user_id=admin_user.id,
            company_id=company.id,
            role=UserRole.COMPANY_ADMIN.value,
            is_active=True
        )
        db.session.add(membership)

        # Initialize industry workspace config safely (persists industry_key & defaults)
        IndustryEngine.initialize_workspace(company, industry)

        # Create email verification token
        raw_token = secrets.token_urlsafe(32)
        token_hash = EmailVerificationToken.hash_token(raw_token)
        verif_token = EmailVerificationToken(
            user_id=admin_user.id,
            token_hash=token_hash,
            expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
            is_consumed=False
        )
        db.session.add(verif_token)
        db.session.commit()

        # Dispatch verification email
        email_result = EmailService.send_verification_email(admin_email, raw_token)

        PlatformActivityService.record_enrollment_status(
            company_id=company.id,
            status="registered",
            actor=admin_user,
            notes=f"Registered under '{industry}' industry by {admin_email}"
        )
        PlatformActivityService.log_activity(
            action="COMPANY_REGISTERED",
            company_id=company.id,
            company_name=company.name,
            actor=admin_user,
            status="success",
            description=f"New {industry} company workspace '{company.name}' registered."
        )

        AuditService.log_event(
            action="COMPANY_REGISTERED",
            actor=admin_user,
            company_id=company.id,
            entity_type="company",
            entity_id=company.id,
            details={
                'company_name': company.name,
                'industry': industry,
                'admin_email': admin_email,
                'email_dispatch': email_result.get('mode')
            }
        )

        login_user(admin_user)

        return jsonify({
            'message': 'Company registration initiated successfully.',
            'company': company.to_dict(),
            'user': admin_user.to_dict(),
            'email_status': email_result
        }), 201

    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'Registration failed: {str(e)}'}), 500


@auth_bp.route('/login', methods=['POST'])
@rate_limit(max_requests=30, window_seconds=300, scope='login')
def login():
    """Authenticates user credentials and initiates session."""
    data = request.get_json() or {}
    email = normalize_email(data.get('email'))
    password = data.get('password')

    if not email or not password:
        return jsonify({'error': 'Email and password are required.'}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        AuditService.log_event(
            action="AUTH_LOGIN_FAILED",
            actor=user,
            outcome=AuditOutcome.FAILURE.value,
            error_category="INVALID_CREDENTIALS",
            details={'email': email}
        )
        return jsonify({'error': 'Invalid email or password.'}), 401

    if not user.is_active:
        return jsonify({'error': 'Account is inactive. Please contact support.'}), 403

    login_user(user, remember=True)

    AuditService.log_event(
        action="AUTH_LOGIN_SUCCESS",
        actor=user,
        company_id=user.primary_company_id,
        entity_type="user",
        entity_id=user.id,
        details={'role': user.role}
    )

    return jsonify({
        'message': 'Login successful.',
        'user': user.to_dict()
    }), 200


@auth_bp.route('/logout', methods=['POST'])
@auth_required
def logout():
    """Terminates active session."""
    user_email = current_user.email
    user_id = current_user.id
    logout_user()
    AuditService.log_event(
        action="AUTH_LOGOUT",
        actor=None,
        details={'email': user_email, 'user_id': user_id}
    )
    return jsonify({'message': 'Logged out successfully.'}), 200


@auth_bp.route('/me', methods=['GET'])
@auth_required
def me():
    """Returns currently authenticated user profile and company info."""
    return jsonify({'user': current_user.to_dict()}), 200


def _as_utc(dt):
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


@auth_bp.route('/verify-email', methods=['POST'])
def verify_email():
    """Consumes a valid, unexpired email verification token and marks user email verified."""
    data = request.get_json() or {}
    token = (data.get('token') or '').strip()

    if not token:
        return jsonify({'error': 'Verification token is required.', 'email_status': 'Pending'}), 400

    token_hash = EmailVerificationToken.hash_token(token)
    token_record = EmailVerificationToken.query.filter_by(token_hash=token_hash).first()

    if not token_record:
        return jsonify({'error': 'Invalid verification token.', 'email_status': 'Pending'}), 400
    if token_record.is_consumed:
        return jsonify({'error': 'This verification token has already been consumed / used.', 'email_status': 'Verified' if token_record.user and token_record.user.is_email_verified else 'Pending'}), 400

    now = datetime.now(timezone.utc)
    if _as_utc(token_record.expires_at) < now:
        return jsonify({
            'error': 'Verification token has expired. Please request a new verification email.',
            'email_status': 'Expired',
            'expired': True,
        }), 400

    user = token_record.user
    user.is_email_verified = True
    token_record.is_consumed = True

    comp = user.primary_company
    # Check if primary company should advance to Pending Review upon email ownership proof.
    # Email verification NEVER automatically approves the company or activates the workspace.
    if user.role in (UserRole.COMPANY_ADMIN.value, UserRole.COMPANY_OWNER.value) and comp:
        comp.email_verified_at = now
        if comp.status == CompanyStatus.PENDING_EMAIL_VERIFICATION.value:
            comp.status = CompanyStatus.PENDING_REVIEW.value
            user.registration_status = RegistrationStatus.COMPANY_APPROVAL_PENDING.value
            CompanyApproval.query.filter_by(company_id=comp.id).update({'status': CompanyStatus.PENDING_REVIEW.value})
            RegistrationRequest.query.filter_by(user_id=user.id, company_id=comp.id).update({
                'status': RegistrationStatus.COMPANY_APPROVAL_PENDING.value
            })
            PlatformActivityService.record_enrollment_status(
                company_id=comp.id,
                status='email_verified',
                actor=user,
                notes='Email ownership verified; awaiting Super Admin company approval.'
            )

    db.session.commit()

    AuditService.log_event(
        action="AUTH_EMAIL_VERIFIED",
        actor=user,
        company_id=user.primary_company_id,
        entity_type="user",
        entity_id=user.id,
        details={'email': user.email}
    )

    statuses = (
        comp.get_workflow_statuses(admin_verified=True)
        if comp
        else {'email': 'Verified', 'company': 'Approved', 'workspace': 'Active'}
    )

    return jsonify({
        'message': 'Email address verified successfully!',
        'statuses': statuses,
        'email_status': statuses['email'],
        'company_status': statuses['company'],
        'workspace_status': statuses['workspace'],
        'company': comp.to_dict() if comp else None,
        'user': user.to_dict(),
    }), 200


@auth_bp.route('/resend-verification', methods=['POST'])
def resend_verification():
    """Resends a new email verification token with 60-second cooldown and truthful delivery status."""
    data = request.get_json() or {}
    email = normalize_email(data.get('email'))
    if not email and current_user and current_user.is_authenticated:
        email = normalize_email(current_user.email)

    if not email:
        return jsonify({'error': 'Work email address is required to resend verification.'}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({'message': 'If an account exists for this email, a verification link has been sent.', 'cooldown_seconds': 60}), 200

    if user.is_email_verified:
        return jsonify({'message': 'This email address is already verified. You can sign in.', 'already_verified': True}), 200

    # Enforce 60-second per-account resend cooldown
    now = datetime.now(timezone.utc)
    latest_tok = (
        EmailVerificationToken.query
        .filter_by(user_id=user.id)
        .order_by(EmailVerificationToken.created_at.desc())
        .first()
    )
    if latest_tok and latest_tok.created_at:
        elapsed = (now - _as_utc(latest_tok.created_at)).total_seconds()
        if elapsed < 60:
            retry_after = max(1, int(60 - elapsed))
            return jsonify({
                'error': f'Please wait {retry_after} seconds before requesting another verification email.',
                'retry_after_seconds': retry_after,
            }), 429

    # Invalidate previous unconsumed tokens
    EmailVerificationToken.query.filter_by(user_id=user.id, is_consumed=False).update({'is_consumed': True})

    raw_token = secrets.token_urlsafe(32)
    token_hash = EmailVerificationToken.hash_token(raw_token)
    new_token = EmailVerificationToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=now + timedelta(hours=24),
        is_consumed=False,
    )
    db.session.add(new_token)
    db.session.commit()

    company_name = user.primary_company.name if user.primary_company else None
    email_result = EmailService.send_verification_email(
        user.email,
        raw_token,
        company_name=company_name,
        recipient_name=user.full_name,
    )

    if not email_result.get('delivered') and email_result.get('mode') != 'test_suppressed':
        AuditService.log_event(
            action='EMAIL_VERIFICATION_RESEND_FAILED',
            actor=user,
            company_id=user.primary_company_id,
            outcome=AuditOutcome.FAILURE.value,
            error_category='EMAIL_DELIVERY_ERROR',
            entity_type='email_verification',
            details={'recipient': user.email, 'mode': email_result.get('mode'), 'reason': email_result.get('message')},
        )
        return jsonify({
            'error': email_result.get('message') or 'Verification email could not be delivered.',
            'result': email_result,
            'cooldown_seconds': 60,
        }), 503

    AuditService.log_event(
        action='AUTH_VERIFICATION_RESENT',
        actor=user,
        company_id=user.primary_company_id,
        entity_type='user',
        entity_id=user.id,
        details={'recipient': user.email, 'mode': email_result.get('mode')},
    )

    return jsonify({
        'message': email_result.get('message') or f'Verification email sent to {user.email}.',
        'result': email_result,
        'cooldown_seconds': 60,
    }), 200


@auth_bp.route('/forgot-password', methods=['POST'])
def forgot_password():
    """Generates a secure, expiring, single-use password reset token."""
    data = request.get_json() or {}
    email = normalize_email(data.get('email'))
    if not email:
        return jsonify({'error': 'Email is required.'}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        # Safe message to prevent user enumeration
        return jsonify({'message': 'If an account exists with this email, password reset instructions have been dispatched.'}), 200

    # Invalidate old reset tokens
    PasswordResetToken.query.filter_by(user_id=user.id, is_consumed=False).update({'is_consumed': True})

    raw_token = secrets.token_urlsafe(32)
    token_hash = PasswordResetToken.hash_token(raw_token)
    reset_record = PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
        is_consumed=False
    )
    db.session.add(reset_record)
    db.session.commit()

    email_result = EmailService.send_password_reset_email(user.email, raw_token)
    frontend_url = current_app.config.get('FRONTEND_BASE_URL', 'http://localhost:5173')
    reset_url = f"{frontend_url}/reset-password?token={raw_token}"

    AuditService.log_event(
        action="AUTH_PASSWORD_RESET_REQUESTED",
        actor=user,
        entity_type="user",
        entity_id=user.id,
        details={'email': user.email, 'dispatch_mode': email_result.get('mode')}
    )

    return jsonify({
        'message': f'Password reset instructions have been dispatched to {user.email}. Please check your inbox.',
        'email_delivered': email_result.get('delivered', False)
    }), 200


@auth_bp.route('/reset-password/validate/<token>', methods=['GET'])
@auth_bp.route('/reset-password/validate', methods=['GET'])
def validate_reset_token(token=None):
    """Checks whether a password reset token is active and valid."""
    if not token:
        token = request.args.get('token', '').strip()
    if not token:
        return jsonify({'error': 'Reset token is required.'}), 400

    token_hash = PasswordResetToken.hash_token(token)
    token_record = PasswordResetToken.query.filter_by(token_hash=token_hash).first()

    if not token_record or token_record.is_consumed:
        return jsonify({'error': 'This password reset link is invalid or has already been used.'}), 400
    if token_record.expires_at < datetime.now(timezone.utc):
        return jsonify({'error': 'This password reset link has expired. Please request a new one.'}), 400

    user = token_record.user
    email = user.email if user else ''
    masked = email
    if '@' in email:
        local, domain = email.split('@', 1)
        if len(local) > 2:
            masked = f"{local[0]}***{local[-1]}@{domain}"
        else:
            masked = f"{local[0]}***@{domain}"

    return jsonify({
        'valid': True,
        'email': masked,
        'user_id': user.id if user else None
    }), 200


@auth_bp.route('/reset-password', methods=['POST'])
def reset_password():
    """Validates single-use reset token and updates account password."""
    data = request.get_json() or {}
    token = (data.get('token') or '').strip()
    new_password = data.get('new_password') or data.get('password')

    if not token:
        return jsonify({'error': 'Reset token is required.'}), 400
    if not new_password or len(new_password) < 8:
        return jsonify({'error': 'New password must be at least 8 characters long.'}), 400

    token_hash = PasswordResetToken.hash_token(token)
    token_record = PasswordResetToken.query.filter_by(token_hash=token_hash).first()

    if not token_record or token_record.is_consumed:
        return jsonify({'error': 'Invalid or already consumed reset token.'}), 400
    if token_record.expires_at < datetime.now(timezone.utc):
        return jsonify({'error': 'Reset token has expired. Please request a new one.'}), 400

    user = token_record.user
    user.set_password(new_password)
    token_record.is_consumed = True
    db.session.commit()

    AuditService.log_event(
        action="AUTH_PASSWORD_RESET_SUCCESS",
        actor=user,
        entity_type="user",
        entity_id=user.id,
        details={'email': user.email}
    )

    return jsonify({'message': 'Password has been successfully updated. You may now log in.'}), 200


# =====================================================================
# INVITATION MANAGEMENT
# =====================================================================

@auth_bp.route('/invite', methods=['POST'])
@hr_manager_required
def create_invitation():
    """
    Creates an invitation for an HR Manager or Employee.
    Company Admin can invite HR Managers and Employees.
    HR Manager can only invite Employees.
    """
    data = request.get_json() or {}
    email = normalize_email(data.get('email'))
    raw_role = (data.get('role') or UserRole.EMPLOYEE.value).strip()
    role_map = {
        'employee': UserRole.EMPLOYEE.value,
        'hr_manager': UserRole.HR_MANAGER.value,
        'hr': UserRole.HR_MANAGER.value,
        'accountant': UserRole.ACCOUNTANT.value,
        'finance_manager': UserRole.ACCOUNTANT.value,
        'admin': UserRole.COMPANY_ADMIN.value,
        'company_admin': UserRole.COMPANY_ADMIN.value,
        'company_owner': UserRole.COMPANY_OWNER.value,
        'quality_manager': UserRole.HR_MANAGER.value,
        'custom': UserRole.CUSTOM.value,
    }
    role = role_map.get(raw_role.lower(), raw_role.upper())
    department_id = data.get('department_id')
    location_id = data.get('location_id')
    designation = (data.get('designation') or '').strip() or None
    intended_role_label = (data.get('intended_role_label') or '').strip() or None
    custom_role_id = data.get('custom_role_id') or None
    employee_code = (data.get('employee_code') or data.get('employee_id') or '').strip()[:50] or None
    raw_emp_type = (data.get('employment_type') or '').strip().lower()
    if raw_emp_type and raw_emp_type not in ALLOWED_EMPLOYMENT_TYPES:
        return jsonify({'error': f"Invalid employment type '{raw_emp_type}'."}), 400
    employment_type = raw_emp_type or None
    team_name = (data.get('team_name') or '').strip()[:120] or None
    reporting_manager_name = (data.get('reporting_manager_name') or '').strip()[:150] or None
    audit_scope = (data.get('audit_scope') or '').strip()[:150] or None
    try:
        max_uses = max(1, int(data.get('max_uses', 1)))
    except (TypeError, ValueError):
        max_uses = 1
    company_id = current_user.primary_company_id

    if not email or '@' not in email:
        return jsonify({'error': 'A valid recipient email is required.'}), 400

    # Role permission check
    if current_user.role == UserRole.HR_MANAGER.value:
        if role != UserRole.EMPLOYEE.value:
            return jsonify({'error': 'HR Managers can only invite Employees.'}), 403
    elif current_user.role in (UserRole.COMPANY_ADMIN.value, UserRole.COMPANY_OWNER.value):
        if role not in [UserRole.COMPANY_OWNER.value, UserRole.COMPANY_ADMIN.value, UserRole.HR_MANAGER.value, UserRole.ACCOUNTANT.value, UserRole.EMPLOYEE.value, UserRole.CUSTOM.value]:
            return jsonify({'error': f"Invalid invitation role '{role}'."}), 400
    else:
        return jsonify({'error': 'Unauthorized to invite users.'}), 403

    # Validate department & branch/location belong to same company
    if department_id:
        dept = Department.query.filter_by(id=department_id, company_id=company_id).first()
        if not dept:
            return jsonify({'error': 'Selected department does not exist in your company.'}), 400
    if location_id:
        loc = CompanyLocation.query.filter_by(id=location_id, company_id=company_id, is_archived=False).first()
        if not loc:
            return jsonify({'error': 'Selected branch or location does not exist in your company.'}), 400

    # Check for existing active user with this email
    existing_user = User.query.filter_by(email=email).first()
    if existing_user:
        membership = CompanyMembership.query.filter_by(user_id=existing_user.id, company_id=company_id).first()
        if membership:
            return jsonify({'error': f'User {email} is already a member of this company.'}), 409

    # Invalidate previous pending invitations to same email
    Invitation.query.filter_by(company_id=company_id, email=email, status=InvitationStatus.PENDING.value).update({
        'status': InvitationStatus.REVOKED.value
    })

    raw_token = secrets.token_urlsafe(32)
    token_hash = Invitation.hash_token(raw_token)
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)

    invitation = Invitation(
        company_id=company_id,
        email=email,
        role=role,
        designation=designation,
        intended_role_label=intended_role_label,
        custom_role_id=custom_role_id,
        department_id=department_id,
        location_id=location_id,
        employee_code=employee_code,
        employment_type=employment_type,
        team_name=team_name,
        reporting_manager_name=reporting_manager_name,
        audit_scope=audit_scope,
        token_hash=token_hash,
        raw_token=raw_token,
        status=InvitationStatus.PENDING.value,
        max_uses=max_uses,
        use_count=0,
        expires_at=expires_at,
        created_by_id=current_user.id
    )
    db.session.add(invitation)
    db.session.commit()

    email_result = EmailService.send_invitation_email(
        to_email=email,
        company_name=current_user.primary_company.name,
        role=role,
        token=raw_token
    )

    AuditService.log_event(
        action="INVITATION_CREATED",
        actor=current_user,
        company_id=company_id,
        entity_type="invitation",
        entity_id=invitation.id,
        details={'recipient_email': email, 'role': role, 'dispatch_mode': email_result.get('mode')}
    )

    frontend_url = current_app.config.get('FRONTEND_BASE_URL', 'http://localhost:5173')
    invite_url = f"{frontend_url}/accept-invitation?token={raw_token}"

    return jsonify({
        'message': f'Invitation successfully created for {email}.',
        'invitation': invitation.to_dict(),
        'email_status': email_result,
        'token': raw_token,
        'invitation_link': f"/accept-invitation?token={raw_token}",
        'full_invite_url': invite_url,
        'email_sent': email_result.get('delivered', False)
    }), 201


@auth_bp.route('/invitations', methods=['GET'])
@hr_manager_required
def list_invitations():
    """Lists company invitations with search, filter, and pagination."""
    company_id = current_user.primary_company_id
    page = int(request.args.get('page', 1))
    per_page = min(int(request.args.get('per_page', 20)), 100)
    search = request.args.get('search', '').strip()
    status = request.args.get('status', '').strip()

    query = Invitation.query.filter_by(company_id=company_id)
    if search:
        query = query.filter(Invitation.email.ilike(f"%{search}%"))
    if status:
        query = query.filter_by(status=status)

    total = query.count()
    invitations = query.order_by(Invitation.id.desc()).offset((page - 1) * per_page).limit(per_page).all()

    return jsonify({
        'invitations': [inv.to_dict() for inv in invitations],
        'total': total,
        'page': page,
        'per_page': per_page
    }), 200


@auth_bp.route('/invitations/<int:inv_id>/resend', methods=['POST'])
@hr_manager_required
def resend_invitation(inv_id: int):
    """Resends an invitation with a fresh token."""
    company_id = current_user.primary_company_id
    invitation = Invitation.query.filter_by(id=inv_id, company_id=company_id).first()
    if not invitation:
        return jsonify({'error': 'Invitation not found.'}), 404

    raw_token = secrets.token_urlsafe(32)
    invitation.token_hash = Invitation.hash_token(raw_token)
    invitation.raw_token = raw_token
    invitation.expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    invitation.status = InvitationStatus.PENDING.value
    db.session.commit()

    email_result = EmailService.send_invitation_email(
        to_email=invitation.email,
        company_name=current_user.primary_company.name,
        role=invitation.role,
        token=raw_token
    )

    AuditService.log_event(
        action="INVITATION_RESENT",
        actor=current_user,
        company_id=company_id,
        entity_type="invitation",
        entity_id=invitation.id,
        details={'recipient_email': invitation.email}
    )

    frontend_url = current_app.config.get('FRONTEND_BASE_URL', 'http://localhost:5173')
    invite_url = f"{frontend_url}/accept-invitation?token={raw_token}"

    return jsonify({
        'message': 'Invitation re-sent successfully.',
        'email_status': email_result,
        'token': raw_token,
        'invitation_link': f"/accept-invitation?token={raw_token}",
        'full_invite_url': invite_url,
        'invitation': invitation.to_dict(),
        'email_sent': email_result.get('delivered', False)
    }), 200


@auth_bp.route('/invitations/<int:inv_id>/revoke', methods=['POST'])
@hr_manager_required
def revoke_invitation(inv_id: int):
    """Revokes a pending invitation."""
    company_id = current_user.primary_company_id
    invitation = Invitation.query.filter_by(id=inv_id, company_id=company_id).first()
    if not invitation:
        return jsonify({'error': 'Invitation not found.'}), 404

    invitation.status = InvitationStatus.REVOKED.value
    db.session.commit()

    AuditService.log_event(
        action="INVITATION_REVOKED",
        actor=current_user,
        company_id=company_id,
        entity_type="invitation",
        entity_id=invitation.id,
        details={'recipient_email': invitation.email}
    )

    return jsonify({'message': 'Invitation revoked.'}), 200


@auth_bp.route('/invitation-details', methods=['GET'])
@auth_bp.route('/invitations/validate/<path:token>', methods=['GET'])
def get_invitation_details(token=None):
    """
    Validates an invitation token and returns non-sensitive metadata for onboarding form.
    Supports token passed via path parameter or ?token= query parameter.
    Flexible matching supports both raw token and SHA-256 token hash.
    """
    if not token:
        token = request.args.get('token', '').strip() or request.args.get('t', '').strip()
    token = extract_invitation_token(token)

    if not token:
        return jsonify({'error': 'Token is required.', 'valid': False}), 400

    token_hash = Invitation.hash_token(token)
    invitation = Invitation.query.filter(
        db.or_(
            Invitation.token_hash == token_hash,
            Invitation.token_hash == token,
            Invitation.raw_token == token
        )
    ).first()

    if not invitation:
        return jsonify({'error': 'Invalid invitation token.', 'valid': False}), 404

    if invitation.status == InvitationStatus.ACCEPTED.value or (invitation.use_count or 0) >= (invitation.max_uses or 1):
        return jsonify({
            'error': 'This invitation has already been accepted or reached its usage limit. Please sign in to your workspace.',
            'valid': False,
            'is_accepted': True
        }), 400

    if invitation.status == InvitationStatus.REVOKED.value:
        return jsonify({
            'error': 'This invitation token was replaced by a newer invitation. Please check your latest email or request a resend.',
            'valid': False,
            'is_revoked': True
        }), 400

    if invitation.expires_at and invitation.expires_at < datetime.now(timezone.utc):
        return jsonify({
            'error': 'This invitation token has expired. Please ask your company administrator to resend.',
            'valid': False,
            'is_expired': True
        }), 400

    inv_dict = invitation.to_dict()
    company_name = invitation.company.name if invitation.company else 'VeriQ Workspace'
    comp_industry = invitation.company.industry if invitation.company else 'it_software'
    ind_cfg = invitation.company.industry_config if invitation.company and hasattr(invitation.company, 'industry_config') else None
    inv_dict['company_name'] = company_name
    inv_dict['company_industry'] = comp_industry
    inv_dict['company_industry_label'] = ind_cfg.industry_label if ind_cfg else comp_industry

    # Non-sensitive company departments, branches, teams, and industry designations for onboarding dropdowns
    company_depts = [
        {'id': d.id, 'name': d.name, 'code': d.code}
        for d in Department.query.filter_by(company_id=invitation.company_id).order_by(Department.name.asc()).all()
    ]
    company_locations = [
        {
            'id': loc.id,
            'name': loc.name,
            'code': loc.code,
            'location_type': loc.location_type,
            'city': loc.city,
        }
        for loc in CompanyLocation.query.filter_by(
            company_id=invitation.company_id, is_active=True, is_archived=False
        ).order_by(CompanyLocation.name.asc()).all()
    ]
    company_teams = [
        {'id': t.id, 'name': t.name, 'team_type': t.team_type}
        for t in ProjectTeam.query.filter_by(company_id=invitation.company_id, status='active').order_by(ProjectTeam.name.asc()).all()
    ]
    industry_designations = [
        d.to_dict()
        for d in IndustryDesignation.query.filter_by(
            industry_key=comp_industry, is_active=True
        ).order_by(IndustryDesignation.sort_order.asc()).all()
    ]

    # Check if there is a pre-created employee profile associated with this exact invited email
    emp = Employee.query.filter_by(company_id=invitation.company_id, email=invitation.email).first()
    if emp:
        inv_dict['employee_name'] = f"{emp.first_name} {emp.last_name}"
        inv_dict['employee_code'] = emp.employee_id_number

    resolved_emp_code = invitation.employee_code or (emp.employee_id_number if emp else None)
    resolved_loc_id = invitation.location_id or (emp.location_id if emp else None)
    resolved_emp_type = invitation.employment_type or (emp.employment_type if emp else None)

    return jsonify({
        'valid': True,
        'invitation': inv_dict,
        'email': invitation.email,
        'role': invitation.role.lower(),
        'designation': invitation.designation or (emp.designation if emp else None),
        'intended_role_label': invitation.intended_role_label,
        'company_name': company_name,
        'company_industry': comp_industry,
        'company_industry_label': inv_dict['company_industry_label'],
        'department_id': invitation.department_id or (emp.department_id if emp else None),
        'department_name': invitation.department.name if invitation.department else (emp.department.name if emp and emp.department else None),
        'departments': company_depts,
        'location_id': resolved_loc_id,
        'location_name': invitation.location.name if invitation.location else (emp.location.name if emp and emp.location else None),
        'locations': company_locations,
        'teams': company_teams,
        'industry_designations': industry_designations,
        'employee_code': resolved_emp_code,
        'employment_type': resolved_emp_type,
        'team_name': invitation.team_name,
        'reporting_manager_name': invitation.reporting_manager_name,
        'audit_scope': invitation.audit_scope,
        'employee_name': inv_dict.get('employee_name'),
    }), 200


@auth_bp.route('/users', methods=['GET'])
@hr_manager_required
def list_company_users():
    """Lists active users belonging to the company for user management."""
    company_id = current_user.primary_company_id
    memberships = CompanyMembership.query.filter_by(company_id=company_id, is_active=True).all()
    users_data = []
    for m in memberships:
        u = m.user
        if not u:
            continue
        emp = u.employee_profile or Employee.query.filter_by(company_id=company_id, email=u.email).first()
        users_data.append({
            'id': u.id,
            'email': u.email,
            'full_name': u.full_name,
            'role': (m.role or u.role).lower(),
            'employee_code': emp.employee_id_number if emp else None,
            'employee_name': f"{emp.first_name} {emp.last_name}" if emp else None,
            'created_at': u.created_at.isoformat() if u.created_at else None,
            'can_view_payroll': True,
        })
    return jsonify({'users': users_data, 'total': len(users_data)}), 200


@auth_bp.route('/users/<int:user_id>/role', methods=['PUT', 'PATCH'])
@company_admin_required
def update_user_role(user_id: int):
    """Updates role for a company member."""
    company_id = current_user.primary_company_id
    membership = CompanyMembership.query.filter_by(user_id=user_id, company_id=company_id).first()
    if not membership:
        return jsonify({'error': 'User not found in this company.'}), 404

    data = request.get_json() or {}
    raw_role = (data.get('role') or '').strip().lower()
    role_map = {
        'employee': UserRole.EMPLOYEE.value,
        'hr_manager': UserRole.HR_MANAGER.value,
        'accountant': UserRole.ACCOUNTANT.value,
        'finance_manager': UserRole.ACCOUNTANT.value,
        'admin': UserRole.COMPANY_ADMIN.value,
        'company_admin': UserRole.COMPANY_ADMIN.value,
        'company_owner': UserRole.COMPANY_OWNER.value,
        'quality_manager': UserRole.HR_MANAGER.value,
        'custom': UserRole.CUSTOM.value,
    }
    role = role_map.get(raw_role, raw_role.upper())

    if role not in [UserRole.COMPANY_OWNER.value, UserRole.COMPANY_ADMIN.value, UserRole.HR_MANAGER.value, UserRole.ACCOUNTANT.value, UserRole.EMPLOYEE.value, UserRole.CUSTOM.value]:
        return jsonify({'error': f"Invalid role '{raw_role}'."}), 400

    membership.role = role
    if membership.user:
        membership.user.role = role
        membership.user.registration_status = RegistrationStatus.ACTIVE.value
    db.session.commit()

    return jsonify({
        'message': f'Role updated successfully to {role}.',
        'role': role
    }), 200


@auth_bp.route('/accept-invitation', methods=['POST'])
@auth_bp.route('/register/employee', methods=['POST'])
@auth_bp.route('/register/hr-manager', methods=['POST'])
@auth_bp.route('/register/data-quality-analyst', methods=['POST'])
def accept_invitation():
    """
    Onboards an invited user with their chosen password, creates User,
    assigns CompanyMembership, links employee record if exists, and marks invitation accepted.
    Supports both /accept-invitation and /register/* endpoint paths.
    """
    data = request.get_json() or {}
    token = extract_invitation_token(data.get('token') or data.get('invitation_token') or '')
    full_name = (data.get('full_name') or '').strip()
    password = data.get('password')
    phone = (data.get('phone') or '').strip()
    raw_country = (data.get('phone_country') or data.get('country') or 'US').strip()
    country_code_map = {
        'India': 'IN', 'United States': 'US', 'United Kingdom': 'GB', 'Canada': 'CA',
        'Australia': 'AU', 'Germany': 'DE', 'France': 'FR'
    }
    phone_country = country_code_map.get(raw_country, raw_country.upper()[:10])

    if not token:
        return jsonify({'error': 'Invitation token is required.'}), 400
    if not full_name:
        return jsonify({'error': 'Full name is required.'}), 400
    if not password or len(password) < 8:
        return jsonify({'error': 'Password must be at least 8 characters long.'}), 400

    token_hash = Invitation.hash_token(token)
    invitation = Invitation.query.filter(
        db.or_(
            Invitation.token_hash == token_hash,
            Invitation.token_hash == token,
            Invitation.raw_token == token
        )
    ).first()

    if not invitation:
        return jsonify({'error': 'Invalid invitation token. Please check the invitation email received.'}), 400

    if invitation.status == InvitationStatus.ACCEPTED.value or (invitation.use_count or 0) >= (invitation.max_uses or 1):
        return jsonify({'error': 'This invitation token has already been accepted. Please sign in to your workspace.'}), 400

    if invitation.expires_at and invitation.expires_at < datetime.now(timezone.utc):
        return jsonify({'error': 'This invitation token has expired. Please ask your administrator to resend.'}), 400

    try:
        user = User.query.filter_by(email=invitation.email).first()
        if not user:
            user = User(
                email=invitation.email,
                full_name=full_name,
                role=invitation.role,
                phone=phone or None,
                phone_country=phone_country,
                is_email_verified=True,  # Proved mailbox ownership by receiving the invitation token
                is_active=True
            )
            user.set_password(password)
            db.session.add(user)
            db.session.flush()
        else:
            user.set_password(password)
            user.full_name = full_name
            user.role = invitation.role
            user.is_email_verified = True
            user.is_active = True
            if phone:
                user.phone = phone
                user.phone_country = phone_country

        # Add company membership
        membership = CompanyMembership.query.filter_by(user_id=user.id, company_id=invitation.company_id).first()
        if not membership:
            membership = CompanyMembership(
                user_id=user.id,
                company_id=invitation.company_id,
                role=invitation.role,
                custom_role_id=invitation.custom_role_id,
                is_active=True
            )
            db.session.add(membership)

        # Mark invitation accepted
        invitation.use_count = (invitation.use_count or 0) + 1
        if invitation.use_count >= (invitation.max_uses or 1):
            invitation.status = InvitationStatus.ACCEPTED.value
        invitation.accepted_at = datetime.now(timezone.utc)

        # Check if employee record already exists with this email in the company
        employee = Employee.query.filter_by(company_id=invitation.company_id, email=invitation.email).first()
        if employee:
            employee.user_id = user.id

        db.session.commit()
        login_user(user)

        AuditService.log_event(
            action="INVITATION_ACCEPTED",
            actor=user,
            company_id=invitation.company_id,
            entity_type="user",
            entity_id=user.id,
            details={'role': invitation.role, 'email': user.email}
        )

        return jsonify({
            'message': 'Welcome to VeriQ! Your account is ready.',
            'user': user.to_dict()
        }), 201

    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'Failed to accept invitation: {str(e)}'}), 500


# =====================================================================
# PHONE VALIDATION & OTP
# =====================================================================

@auth_bp.route('/phone/validate', methods=['POST'])
def validate_phone():
    """Validates phone number using Google's libphonenumber."""
    data = request.get_json() or {}
    phone = data.get('phone', '')
    country = data.get('country', 'US')
    res = PhoneService.validate_and_normalize(phone, country)
    return jsonify(res), (200 if res['valid'] else 400)


@auth_bp.route('/phone/send-otp', methods=['POST'])
@auth_required
def send_otp():
    """Generates and sends a 6-digit OTP code to the specified phone number."""
    data = request.get_json() or {}
    phone = data.get('phone', '')
    country = data.get('country', 'US')
    res = PhoneService.generate_and_send_otp(current_user.id, phone, country)
    return jsonify(res), (200 if res['success'] else 400)


@auth_bp.route('/phone/verify-otp', methods=['POST'])
@auth_required
def verify_otp():
    """Verifies user-submitted OTP code and updates user/employee verified state."""
    data = request.get_json() or {}
    phone = data.get('phone', '')
    otp_code = data.get('otp', '')
    country = data.get('country', 'US')

    res = PhoneService.verify_otp(phone, otp_code, country)
    if res['success']:
        current_user.phone = res['phone']
        current_user.phone_country = country
        current_user.is_phone_verified = True
        if current_user.employee_profile:
            current_user.employee_profile.phone = res['phone']
            current_user.employee_profile.is_phone_verified = True
        db.session.commit()

        AuditService.log_event(
            action="PHONE_VERIFIED",
            actor=current_user,
            details={'phone': res['phone']}
        )

    return jsonify(res), (200 if res['success'] else 400)


@auth_bp.route('/email-status', methods=['GET'])
def email_delivery_status():
    """Returns non-sensitive transactional email provider readiness status."""
    import os
    from ..services.email_service import EmailService

    status = EmailService.get_provider_status()
    provider = status.get('provider')
    configured = bool(status.get('configured'))
    https_api_ready = bool(status.get('https_api_ready'))

    if not configured:
        message = (
            'No email provider configured on this server. '
            'Configure BREVO_API_KEY (recommended for Render Free Tier HTTPS 443), '
            'RESEND_API_KEY, SENDGRID_API_KEY, or SMTP credentials.'
        )
    elif provider == 'brevo' and EmailService._resolve_sender() == 'no-reply@veriq.io':
        message = (
            'BREVO_API_KEY is set, but MAIL_FROM is still unverified default no-reply@veriq.io. '
            'Set MAIL_FROM to your verified Brevo sender email (e.g., your Gmail address).'
        )
    elif provider == 'smtp' and os.environ.get('RENDER'):
        message = (
            'SMTP is configured, but Render Free Tier blocks outbound SMTP ports (25/465/587). '
            'Set BREVO_API_KEY, RESEND_API_KEY, or SENDGRID_API_KEY for HTTPS (port 443) delivery.'
        )
    else:
        message = f"Email delivery configured using {provider}."

    return jsonify({
        'configured': configured,
        'provider': provider,
        'https_api_ready': https_api_ready,
        'message': message,
    }), 200

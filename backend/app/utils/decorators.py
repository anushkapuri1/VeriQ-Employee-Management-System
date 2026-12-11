from functools import wraps
from flask import jsonify, request
from flask_login import current_user
from app.models.enums import UserRole, AuditOutcome
from app.services.audit_service import AuditService


def auth_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not current_user.is_authenticated:
            AuditService.log_event(
                action="AUTH_ACCESS_DENIED",
                actor=None,
                outcome=AuditOutcome.DENIED.value,
                error_category="UNAUTHORIZED",
                details={'path': request.path, 'reason': 'User not authenticated'}
            )
            return jsonify({'error': 'Authentication required. Please log in.', 'code': 'UNAUTHORIZED'}), 401

        if not current_user.is_active:
            return jsonify({'error': 'Account is inactive. Please contact your company administrator.', 'code': 'ACCOUNT_INACTIVE'}), 403

        return f(*args, **kwargs)
    return decorated


def permission_required(permission_code: str):
    """Granular permission check supporting built-in roles AND custom company roles."""
    def wrapper(f):
        @wraps(f)
        @auth_required
        def decorated(*args, **kwargs):
            if current_user.role == UserRole.SUPER_ADMIN.value:
                AuditService.log_event(
                    action="AUTHORIZATION_DENIED",
                    actor=current_user,
                    outcome=AuditOutcome.DENIED.value,
                    error_category="TENANT_PRIVACY_SHIELD",
                    details={'path': request.path, 'required_permission': permission_code, 'user_role': current_user.role}
                )
                return jsonify({'error': 'Tenant workspace permission required (Super Admin blocked by Privacy Shield).', 'code': 'FORBIDDEN'}), 403

            if not current_user.has_permission(permission_code):
                AuditService.log_event(
                    action="AUTHORIZATION_DENIED",
                    actor=current_user,
                    company_id=current_user.primary_company_id,
                    outcome=AuditOutcome.DENIED.value,
                    error_category="MISSING_PERMISSION",
                    details={'path': request.path, 'required_permission': permission_code, 'user_role': current_user.role}
                )
                return jsonify({'error': f'Permission denied: requires {permission_code}.', 'code': 'FORBIDDEN'}), 403
            return f(*args, **kwargs)
        return decorated
    return wrapper


def company_admin_required(f):
    @wraps(f)
    @auth_required
    def decorated(*args, **kwargs):
        allowed = [UserRole.COMPANY_ADMIN.value, UserRole.COMPANY_OWNER.value]
        if current_user.role not in allowed and not current_user.has_permission('company.settings.manage'):
            AuditService.log_event(
                action="AUTHORIZATION_DENIED",
                actor=current_user,
                company_id=current_user.primary_company_id,
                outcome=AuditOutcome.DENIED.value,
                error_category="FORBIDDEN_ROLE",
                details={'path': request.path, 'required_role': 'COMPANY_ADMIN / COMPANY_OWNER', 'user_role': current_user.role}
            )
            return jsonify({'error': 'Company Administrator permissions required.', 'code': 'FORBIDDEN'}), 403
        return f(*args, **kwargs)
    return decorated


def hr_manager_required(f):
    @wraps(f)
    @auth_required
    def decorated(*args, **kwargs):
        allowed = [UserRole.COMPANY_ADMIN.value, UserRole.COMPANY_OWNER.value, UserRole.HR_MANAGER.value]
        if current_user.role not in allowed and not current_user.has_permission('employees.manage'):
            AuditService.log_event(
                action="AUTHORIZATION_DENIED",
                actor=current_user,
                company_id=current_user.primary_company_id,
                outcome=AuditOutcome.DENIED.value,
                error_category="FORBIDDEN_ROLE",
                details={'path': request.path, 'required_roles': allowed, 'user_role': current_user.role}
            )
            return jsonify({'error': 'HR Manager permissions required.', 'code': 'FORBIDDEN'}), 403
        return f(*args, **kwargs)
    return decorated


def employee_required(f):
    @wraps(f)
    @auth_required
    def decorated(*args, **kwargs):
        allowed = [
            UserRole.COMPANY_ADMIN.value,
            UserRole.COMPANY_OWNER.value,
            UserRole.HR_MANAGER.value,
            UserRole.EMPLOYEE.value,
            UserRole.CUSTOM.value,
        ]
        if current_user.role not in allowed:
            return jsonify({'error': 'Employee access required.', 'code': 'FORBIDDEN'}), 403
        return f(*args, **kwargs)
    return decorated


def super_admin_required(f):
    @wraps(f)
    @auth_required
    def decorated(*args, **kwargs):
        if current_user.role != UserRole.SUPER_ADMIN.value:
            AuditService.log_event(
                action="AUTHORIZATION_DENIED",
                actor=current_user,
                outcome=AuditOutcome.DENIED.value,
                error_category="FORBIDDEN_ROLE",
                details={'path': request.path, 'required_role': UserRole.SUPER_ADMIN.value, 'user_role': current_user.role}
            )
            return jsonify({'error': 'Super Administrator permissions required.', 'code': 'FORBIDDEN'}), 403
        return f(*args, **kwargs)
    return decorated

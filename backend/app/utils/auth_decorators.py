from functools import wraps
from flask import jsonify, request
from flask_login import current_user
from app.services.audit_service import log_failure

def roles_required(*allowed_roles):
    """
    Decorator to restrict access to authenticated users having one of the specified roles.
    Supported roles: 'super_admin', 'admin', 'hr_manager', 'quality_manager', 'employee', 'viewer'
    Also verifies company account is active (not suspended) for tenant users.
    Logs unauthorized attempts with failure_stage='authorization' and result='DENIED'.
    """
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            if not current_user.is_authenticated:
                return jsonify({'error': 'Authentication required. Please log in.'}), 401

            user_role = (getattr(current_user, 'role', '') or '').lower()
            allowed = [r.lower() for r in allowed_roles]
            if 'quality_manager' in allowed and 'quality_analyst' not in allowed:
                allowed.append('quality_analyst')
            if 'quality_analyst' in allowed and 'quality_manager' not in allowed:
                allowed.append('quality_manager')

            # Check if company is suspended (super_admin is exempt)
            if user_role != 'super_admin' and getattr(current_user, 'company', None):
                if current_user.company.status == 'suspended' or not current_user.company.is_active:
                    log_failure(
                        action=f"ACCESS_{request.endpoint or 'ENDPOINT'}",
                        entity_type='Endpoint',
                        failure_stage='authorization',
                        failure_reason='Company account is suspended',
                        error_category='Authorization',
                        status_code=403,
                        result='DENIED',
                        user_email=getattr(current_user, 'email', None),
                        user_id=getattr(current_user, 'id', None),
                        company_id=getattr(current_user, 'company_id', None),
                        actor_role=user_role
                    )
                    return jsonify({'error': 'Company account is suspended. Please contact platform support.'}), 403

            if user_role not in allowed:
                log_failure(
                    action=f"ACCESS_{request.endpoint or 'ENDPOINT'}",
                    entity_type='Endpoint',
                    failure_stage='authorization',
                    failure_reason=f'Access denied: requires one of the following roles: {", ".join(allowed_roles)}',
                    error_category='Authorization',
                    status_code=403,
                    result='DENIED',
                    user_email=getattr(current_user, 'email', None),
                    user_id=getattr(current_user, 'id', None),
                    company_id=getattr(current_user, 'company_id', None),
                    actor_role=user_role
                )
                return jsonify({
                    'error': f'Access denied: requires one of the following roles: {", ".join(allowed_roles)}'
                }), 403
            return f(*args, **kwargs)
        return decorated_function
    return decorator

def super_admin_required(f):
    """Restricts access to Platform Super Admin only."""
    return roles_required('super_admin')(f)

def company_admin_required(f):
    """Restricts access to Company Admin only."""
    return roles_required('admin')(f)

def hr_required(f):
    """Restricts access to Company Admin or HR Manager."""
    return roles_required('admin', 'hr_manager')(f)

def quality_analyst_required(f):
    """Restricts access to Company Admin or Quality Manager."""
    return roles_required('admin', 'quality_manager')(f)

def employee_required(f):
    """Restricts access to Employee self-service users."""
    return roles_required('employee', 'admin', 'hr_manager')(f)

def payroll_access_required(f):
    """
    Restricts access to Company Admin or HR Manager with explicit can_view_payroll permission.
    """
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not current_user.is_authenticated:
            return jsonify({'error': 'Authentication required. Please log in.'}), 401

        role = (getattr(current_user, 'role', '') or '').lower()
        if role == 'super_admin':
            return f(*args, **kwargs)

        if role == 'admin':
            return f(*args, **kwargs)

        if role == 'hr_manager':
            if getattr(current_user, 'can_view_payroll', False):
                return f(*args, **kwargs)
            log_failure(
                action=f"ACCESS_{request.endpoint or 'PAYROLL'}",
                entity_type='Payroll',
                failure_stage='authorization',
                failure_reason='Payroll access denied: HR Manager missing can_view_payroll permission',
                error_category='Authorization',
                status_code=403,
                result='DENIED',
                user_email=getattr(current_user, 'email', None),
                user_id=getattr(current_user, 'id', None),
                company_id=getattr(current_user, 'company_id', None),
                actor_role=role
            )
            return jsonify({
                'error': 'Payroll access denied. You do not have permission to view or manage payroll. Please contact your Company Admin.'
            }), 403

        log_failure(
            action=f"ACCESS_{request.endpoint or 'PAYROLL'}",
            entity_type='Payroll',
            failure_stage='authorization',
            failure_reason='Payroll management requires Company Admin privileges or authorized HR Manager',
            error_category='Authorization',
            status_code=403,
            result='DENIED',
            user_email=getattr(current_user, 'email', None),
            user_id=getattr(current_user, 'id', None),
            company_id=getattr(current_user, 'company_id', None),
            actor_role=role
        )
        return jsonify({
            'error': 'Access denied: Payroll management requires Company Admin privileges or an authorized HR Manager account.'
        }), 403
    return decorated_function

# Legacy aliases for backward compatibility
admin_required = company_admin_required
quality_manager_required = quality_analyst_required

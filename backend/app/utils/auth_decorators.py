from functools import wraps
from flask import jsonify
from flask_login import current_user

def roles_required(*allowed_roles):
    """
    Decorator to restrict access to authenticated users having one of the specified roles.
    Supported roles: 'admin', 'quality_manager', 'viewer'
    """
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            if not current_user.is_authenticated:
                return jsonify({'error': 'Authentication required. Please log in.'}), 401

            user_role = (getattr(current_user, 'role', '') or '').lower()
            allowed = [r.lower() for r in allowed_roles]

            if user_role not in allowed:
                return jsonify({
                    'error': f'Access denied: requires one of the following roles: {", ".join(allowed_roles)}'
                }), 403
            return f(*args, **kwargs)
        return decorated_function
    return decorator

def admin_required(f):
    """Convenience decorator requiring the 'admin' role."""
    return roles_required('admin')(f)

def quality_manager_required(f):
    """Convenience decorator requiring either 'admin' or 'quality_manager' role."""
    return roles_required('admin', 'quality_manager')(f)

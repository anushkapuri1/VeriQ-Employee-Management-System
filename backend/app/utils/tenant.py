from flask import abort
from flask_login import current_user

def get_current_company_id() -> int:
    """
    Returns the company_id for the current authenticated user.
    Never trusts client parameters or request payload for company scoping.
    """
    if not current_user or not getattr(current_user, 'is_authenticated', False):
        abort(401, description="Authentication required")
    cid = getattr(current_user, 'company_id', None)
    if not cid:
        abort(403, description="No company workspace associated with this account")
    return cid

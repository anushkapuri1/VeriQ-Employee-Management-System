import json
from datetime import datetime, timezone
from app import db
from app.models.audit_log import AuditLog

def log_event(user_email: str, action: str, entity_type: str,
              entity_id: str = None, description: str = '',
              previous_values: dict = None, new_values: dict = None,
              user_id: int = None):
    """Record an audit trail event. Must be called within an active DB transaction."""
    log = AuditLog(
        timestamp=datetime.now(timezone.utc),
        user_email=user_email,
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        description=description,
        previous_values=json.dumps(previous_values) if previous_values else None,
        new_values=json.dumps(new_values) if new_values else None,
    )
    db.session.add(log)
    return log

from datetime import datetime, timezone
from app.models.base import db
from app.models.enums import AuditOutcome, AuditHealthStatus

class AuditEvent(db.Model):
    __tablename__ = 'audit_events'
    __table_args__ = (
        db.Index('ix_audit_events_company_action_time', 'company_id', 'action', 'created_at'),
        db.Index('ix_audit_events_actor', 'actor_id', 'created_at'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=True, index=True)
    actor_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)
    actor_role = db.Column(db.String(50), nullable=True)
    
    action = db.Column(db.String(100), nullable=False, index=True)
    entity_type = db.Column(db.String(50), nullable=True, index=True)
    entity_id = db.Column(db.Integer, nullable=True)
    outcome = db.Column(db.String(20), nullable=False, default=AuditOutcome.SUCCESS.value, index=True)
    
    error_category = db.Column(db.String(100), nullable=True)
    request_id = db.Column(db.String(64), nullable=True, index=True)
    ip_address = db.Column(db.String(45), nullable=True)
    details_json = db.Column(db.JSON, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False, index=True)

    actor = db.relationship('User', foreign_keys=[actor_id])

    def to_dict(self):
        details = self.details_json if isinstance(self.details_json, dict) else {}
        desc = details.get('description') or details.get('reason')
        if not desc:
            action_clean = self.action.replace('_', ' ').title()
            desc = f"{action_clean} on {self.entity_type or 'system'}" + (f" #{self.entity_id}" if self.entity_id else "")

        ts = self.created_at.isoformat() if self.created_at else None
        return {
            'id': self.id,
            'company_id': self.company_id,
            'actor_id': self.actor_id,
            'actor_name': self.actor.full_name if self.actor else 'System / Anonymous',
            'actor_email': self.actor.email if self.actor else None,
            'user_email': self.actor.email if self.actor else (details.get('recipient_email') or 'System'),
            'actor_role': self.actor_role or (self.actor.role if self.actor else 'system'),
            'action': self.action,
            'entity_type': self.entity_type or 'Record',
            'entity_id': self.entity_id,
            'outcome': self.outcome,
            'result': self.outcome,
            'error_category': self.error_category,
            'failure_stage': self.error_category or details.get('failure_stage'),
            'failure_reason': details.get('failure_reason') or details.get('error'),
            'is_transaction_rolled_back': bool(details.get('transaction_rolled_back', False)),
            'description': desc,
            'correlation_id': self.request_id,
            'request_id': self.request_id,
            'ip_address': self.ip_address,
            'details': details,
            'previous_values': details.get('previous_values') or details.get('old_state'),
            'new_values': details.get('new_values') or details.get('new_state') or details,
            'created_at': ts,
            'timestamp': ts,
        }


class AuditSystemHealthEvent(db.Model):
    __tablename__ = 'audit_system_health_events'

    id = db.Column(db.Integer, primary_key=True)
    event_type = db.Column(db.String(100), nullable=False, index=True)  # DB_WRITE, FALLBACK_DUMP, INTEGRITY_CHECK
    status = db.Column(db.String(50), nullable=False, default=AuditHealthStatus.HEALTHY.value)
    message = db.Column(db.Text, nullable=False)
    details_json = db.Column(db.JSON, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'event_type': self.event_type,
            'status': self.status,
            'message': self.message,
            'details': self.details_json,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

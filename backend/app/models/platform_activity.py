from datetime import datetime, timezone
from app.models.base import db

class PlatformActivityEvent(db.Model):
    """
    Platform-level activity ledger for VeriQ Super Admin.
    Tracks global tenant onboarding, approvals, suspensions, configurations, and platform errors.
    Zero leakage of internal tenant salary or employee personal details.
    """
    __tablename__ = 'platform_activity_events'
    __table_args__ = (
        db.Index('ix_platform_activity_action_time', 'action', 'created_at'),
        db.Index('ix_platform_activity_company_time', 'company_id', 'created_at'),
    )

    id = db.Column(db.Integer, primary_key=True)
    action = db.Column(db.String(100), nullable=False, index=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='SET NULL'), nullable=True, index=True)
    company_name = db.Column(db.String(200), nullable=True)
    
    actor_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)
    actor_email = db.Column(db.String(255), nullable=True)
    actor_role = db.Column(db.String(50), nullable=True)
    
    status = db.Column(db.String(20), nullable=False, default='success')  # 'success', 'failure', 'warning', 'info'
    description = db.Column(db.Text, nullable=False)
    details_json = db.Column(db.JSON, nullable=True)
    
    ip_address = db.Column(db.String(45), nullable=True)
    request_id = db.Column(db.String(64), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False, index=True)

    actor = db.relationship('User', foreign_keys=[actor_id])
    company = db.relationship('Company', foreign_keys=[company_id])

    def to_dict(self):
        details = self.details_json if isinstance(self.details_json, dict) else {}
        return {
            'id': self.id,
            'action': self.action,
            'company_id': self.company_id,
            'company_name': self.company_name or (self.company.name if self.company else None),
            'actor_id': self.actor_id,
            'actor_email': self.actor_email or (self.actor.email if self.actor else 'System'),
            'actor_role': self.actor_role or (self.actor.role if self.actor else 'SYSTEM'),
            'status': self.status,
            'description': self.description,
            'details': details,
            'ip_address': self.ip_address,
            'request_id': self.request_id,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class CompanyEnrollmentHistory(db.Model):
    """
    Tracks complete registration and enrollment timeline for customer companies.
    """
    __tablename__ = 'company_enrollment_history'
    __table_args__ = (
        db.Index('ix_company_enrollment_time', 'company_id', 'created_at'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    status = db.Column(db.String(50), nullable=False)
    actor_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    actor_email = db.Column(db.String(255), nullable=True)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False, index=True)

    actor = db.relationship('User', foreign_keys=[actor_id])

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'status': self.status,
            'actor_id': self.actor_id,
            'actor_email': self.actor_email or (self.actor.email if self.actor else 'System'),
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

from datetime import datetime, timezone
from app.models.base import db
from app.models.enums import ApprovalStatus, ApprovalCategory

class ApprovalPolicy(db.Model):
    __tablename__ = 'approval_policies'
    __table_args__ = (
        db.UniqueConstraint('company_id', 'category', name='uq_company_approval_category'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    category = db.Column(db.String(50), nullable=False)
    requires_approval = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'category': self.category,
            'requires_approval': self.requires_approval,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }


class ApprovalRequest(db.Model):
    __tablename__ = 'approval_requests'
    __table_args__ = (
        db.Index('ix_approval_requests_company_status', 'company_id', 'status'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    requester_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    
    category = db.Column(db.String(50), nullable=False, default=ApprovalCategory.EMPLOYEE_UPDATE.value, index=True)
    entity_type = db.Column(db.String(50), nullable=False, default='employee', index=True)
    entity_id = db.Column(db.Integer, nullable=True, index=True)
    
    title = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text, nullable=True)
    
    current_values = db.Column(db.JSON, nullable=True)
    proposed_values = db.Column(db.JSON, nullable=False)
    
    status = db.Column(db.String(50), nullable=False, default=ApprovalStatus.PENDING.value, index=True)
    
    reviewer_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    review_notes = db.Column(db.Text, nullable=True)
    reviewed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False, index=True)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    requester = db.relationship('User', foreign_keys=[requester_id])
    reviewer = db.relationship('User', foreign_keys=[reviewer_id])
    history = db.relationship('ApprovalRequestHistory', backref='approval_request', lazy='dynamic', cascade='all, delete-orphan')

    def to_dict(self):
        status_val = 'pending_approval' if self.status == 'pending' else self.status
        return {
            'id': self.id,
            'company_id': self.company_id,
            'requester_id': self.requester_id,
            'requester_name': self.requester.full_name if self.requester else 'Unknown',
            'requester_email': self.requester.email if self.requester else None,
            'submitter_name': self.requester.full_name if self.requester else 'Unknown',
            'submitter_email': self.requester.email if self.requester else None,
            'submitter_notes': self.description,
            'category': self.category,
            'change_category': self.category,
            'entity_type': self.entity_type,
            'entity_id': self.entity_id,
            'target_id': self.entity_id,
            'target_name': self.title,
            'title': self.title,
            'description': self.description,
            'current_values': self.current_values,
            'proposed_values': self.proposed_values,
            'status': status_val,
            'raw_status': self.status,
            'reviewer_id': self.reviewer_id,
            'reviewer_name': self.reviewer.full_name if self.reviewer else None,
            'review_notes': self.review_notes,
            'reviewed_at': self.reviewed_at.isoformat() if self.reviewed_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
            'history': [h.to_dict() for h in self.history.order_by(ApprovalRequestHistory.id.asc()).all()]
        }


class ApprovalRequestHistory(db.Model):
    __tablename__ = 'approval_request_history'

    id = db.Column(db.Integer, primary_key=True)
    approval_request_id = db.Column(db.Integer, db.ForeignKey('approval_requests.id', ondelete='CASCADE'), nullable=False, index=True)
    actor_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    action = db.Column(db.String(50), nullable=False)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    actor = db.relationship('User', foreign_keys=[actor_id])

    def to_dict(self):
        return {
            'id': self.id,
            'approval_request_id': self.approval_request_id,
            'actor_id': self.actor_id,
            'actor_name': self.actor.full_name if self.actor else 'System',
            'action': self.action,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

from datetime import datetime, timezone
from app.models.base import db
from app.models.enums import CorrectionStatus

class EmployeeCorrectionRequest(db.Model):
    __tablename__ = 'employee_correction_requests'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False, index=True)
    requested_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    
    field_name = db.Column(db.String(100), nullable=False)
    current_value = db.Column(db.Text, nullable=True)
    proposed_value = db.Column(db.Text, nullable=False)
    reason = db.Column(db.Text, nullable=False)
    
    status = db.Column(db.String(50), nullable=False, default=CorrectionStatus.PENDING.value, index=True)
    reviewer_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    review_notes = db.Column(db.Text, nullable=True)
    reviewed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    requester = db.relationship('User', foreign_keys=[requested_by_user_id])
    reviewer = db.relationship('User', foreign_keys=[reviewer_id])

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'employee_id': self.employee_id,
            'employee_name': self.employee.full_name if self.employee else None,
            'employee_id_number': self.employee.employee_id_number if self.employee else None,
            'requested_by_user_id': self.requested_by_user_id,
            'requested_by_name': self.requester.full_name if self.requester else None,
            'field_name': self.field_name,
            'current_value': self.current_value,
            'proposed_value': self.proposed_value,
            'reason': self.reason,
            'status': self.status,
            'reviewer_id': self.reviewer_id,
            'reviewer_name': self.reviewer.full_name if self.reviewer else None,
            'review_notes': self.review_notes,
            'reviewed_at': self.reviewed_at.isoformat() if self.reviewed_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }

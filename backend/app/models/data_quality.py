from datetime import datetime, timezone
from app import db

class DataQualityIssue(db.Model):
    __tablename__ = 'data_quality_issues'
    id = db.Column(db.Integer, primary_key=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False)
    category = db.Column(db.String(50), nullable=False)
    description = db.Column(db.Text, nullable=False)
    severity = db.Column(db.String(20), nullable=False)  # Critical, High, Medium, Low
    suggested_correction = db.Column(db.Text)
    status = db.Column(db.String(30), default='Pending Review')  # Pending Review, Reviewed, Resolved
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    resolved_at = db.Column(db.DateTime)
    resolved_by_id = db.Column(db.Integer, db.ForeignKey('users.id'))

    def to_dict(self):
        emp = self.employee
        display_status = 'Pending Review' if self.status == 'Open' else self.status
        return {
            'id': self.id,
            'employee_id': emp.employee_id if emp else None,
            'employee_name': emp.full_name if emp else None,
            'db_employee_id': self.employee_id,
            'category': self.category,
            'description': self.description,
            'severity': self.severity,
            'suggested_correction': self.suggested_correction,
            'status': display_status,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'resolved_at': self.resolved_at.isoformat() if self.resolved_at else None,
        }

class QualityTarget(db.Model):
    __tablename__ = 'quality_targets'
    id = db.Column(db.Integer, primary_key=True)
    metric_name = db.Column(db.String(100), nullable=False, unique=True)
    target_value = db.Column(db.Numeric(5, 2), nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc),
                           onupdate=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            'id': self.id,
            'metric_name': self.metric_name,
            'target_value': float(self.target_value),
        }

class ValidationEvent(db.Model):
    __tablename__ = 'validation_events'
    id = db.Column(db.Integer, primary_key=True)
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    field_name = db.Column(db.String(50), nullable=False)
    submitted_value = db.Column(db.Text)
    rule_triggered = db.Column(db.String(100), nullable=False)
    result = db.Column(db.String(10), nullable=False)  # pass / fail
    session_id = db.Column(db.String(50))

    def to_dict(self):
        return {
            'id': self.id,
            'timestamp': self.timestamp.isoformat() if self.timestamp else None,
            'field_name': self.field_name,
            'submitted_value': self.submitted_value,
            'rule_triggered': self.rule_triggered,
            'result': self.result,
        }

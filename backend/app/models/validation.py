from datetime import datetime, timezone
from app.models.base import db
from app.models.enums import DefectSeverity

class ValidationRule(db.Model):
    __tablename__ = 'validation_rules'

    id = db.Column(db.Integer, primary_key=True)
    rule_code = db.Column(db.String(50), unique=True, nullable=False, index=True)
    category = db.Column(db.String(100), nullable=False, index=True)
    name = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, nullable=False)
    severity = db.Column(db.String(20), nullable=False, default=DefectSeverity.MEDIUM.value)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    results = db.relationship('ValidationResult', backref='rule', lazy='dynamic')
    defects = db.relationship('DataDefect', backref='rule', lazy='dynamic')

    def to_dict(self):
        return {
            'id': self.id,
            'rule_code': self.rule_code,
            'category': self.category,
            'name': self.name,
            'description': self.description,
            'severity': self.severity,
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class ValidationRun(db.Model):
    __tablename__ = 'validation_runs'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    run_number = db.Column(db.Integer, nullable=False)
    triggered_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    
    status = db.Column(db.String(50), nullable=False, default="completed", index=True)
    started_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    completed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    
    total_records_evaluated = db.Column(db.Integer, default=0, nullable=False)
    total_checks_passed = db.Column(db.Integer, default=0, nullable=False)
    total_checks_failed = db.Column(db.Integer, default=0, nullable=False)
    
    # Authoritative Quality Metrics
    record_validity_rate = db.Column(db.Numeric(5, 2), default=0.0, nullable=False)
    check_pass_rate = db.Column(db.Numeric(5, 2), default=0.0, nullable=False)
    safe_error_info = db.Column(db.Text, nullable=True)

    triggered_by = db.relationship('User', foreign_keys=[triggered_by_id])
    results = db.relationship('ValidationResult', backref='validation_run', lazy='dynamic', cascade='all, delete-orphan')
    defects = db.relationship('DataDefect', backref='validation_run', lazy='dynamic')

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'run_number': self.run_number,
            'triggered_by_id': self.triggered_by_id,
            'triggered_by_name': self.triggered_by.full_name if self.triggered_by else 'System Auto',
            'status': self.status,
            'started_at': self.started_at.isoformat() if self.started_at else None,
            'completed_at': self.completed_at.isoformat() if self.completed_at else None,
            'total_records_evaluated': self.total_records_evaluated,
            'total_checks_passed': self.total_checks_passed,
            'total_checks_failed': self.total_checks_failed,
            'record_validity_rate': float(self.record_validity_rate) if self.record_validity_rate is not None else 0.0,
            'check_pass_rate': float(self.check_pass_rate) if self.check_pass_rate is not None else 0.0,
            'safe_error_info': self.safe_error_info
        }


class ValidationResult(db.Model):
    __tablename__ = 'validation_results'

    id = db.Column(db.Integer, primary_key=True)
    validation_run_id = db.Column(db.Integer, db.ForeignKey('validation_runs.id', ondelete='CASCADE'), nullable=False, index=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    rule_id = db.Column(db.Integer, db.ForeignKey('validation_rules.id', ondelete='CASCADE'), nullable=False, index=True)
    
    entity_type = db.Column(db.String(50), nullable=False, default="employee", index=True)
    entity_id = db.Column(db.Integer, nullable=True, index=True)
    status = db.Column(db.String(20), nullable=False, default="passed", index=True)  # 'passed' or 'failed'
    message = db.Column(db.Text, nullable=False)
    details_json = db.Column(db.JSON, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'validation_run_id': self.validation_run_id,
            'company_id': self.company_id,
            'rule_id': self.rule_id,
            'rule_code': self.rule.rule_code if self.rule else None,
            'rule_name': self.rule.name if self.rule else None,
            'severity': self.rule.severity if self.rule else 'medium',
            'entity_type': self.entity_type,
            'entity_id': self.entity_id,
            'status': self.status,
            'message': self.message,
            'details': self.details_json,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

from datetime import datetime, timezone
from app.models.base import db
from app.models.enums import DefectSeverity, DefectStatus

class DataDefect(db.Model):
    __tablename__ = 'data_defects'
    __table_args__ = (
        db.Index('ix_data_defects_company_status_severity', 'company_id', 'status', 'severity'),
        db.Index('ix_data_defects_entity', 'company_id', 'entity_type', 'entity_id'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    validation_run_id = db.Column(db.Integer, db.ForeignKey('validation_runs.id', ondelete='SET NULL'), nullable=True, index=True)
    validation_result_id = db.Column(db.Integer, db.ForeignKey('validation_results.id', ondelete='SET NULL'), nullable=True, index=True)
    rule_id = db.Column(db.Integer, db.ForeignKey('validation_rules.id', ondelete='CASCADE'), nullable=False, index=True)
    
    entity_type = db.Column(db.String(50), nullable=False, default="employee", index=True)
    entity_id = db.Column(db.Integer, nullable=True, index=True)
    defect_category = db.Column(db.String(100), nullable=False, index=True)
    severity = db.Column(db.String(20), nullable=False, default=DefectSeverity.MEDIUM.value, index=True)
    status = db.Column(db.String(50), nullable=False, default=DefectStatus.OPEN.value, index=True)
    
    assigned_to_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    resolution_notes = db.Column(db.Text, nullable=True)
    resolved_at = db.Column(db.DateTime(timezone=True), nullable=True)
    
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    assigned_to = db.relationship('User', foreign_keys=[assigned_to_id])
    history = db.relationship('DefectHistory', backref='defect', lazy='dynamic', cascade='all, delete-orphan')

    def to_dict(self):
        rule_desc = self.rule.description if (self.rule and self.rule.description) else None
        if not rule_desc:
            rule_desc = self.rule.name if self.rule else f"Data defect identified in {self.defect_category}"

        emp_code = f"EMP-{self.entity_id}" if self.entity_id else "EMP-REC"
        emp_name = None
        if self.entity_type == 'employee' and self.entity_id:
            from app.models.employee import Employee
            emp = Employee.query.filter_by(id=self.entity_id).first()
            if emp:
                emp_code = emp.employee_id_number or f"EMP-{emp.id}"
                emp_name = f"{emp.first_name} {emp.last_name}"

        return {
            'id': self.id,
            'company_id': self.company_id,
            'validation_run_id': self.validation_run_id,
            'validation_result_id': self.validation_result_id,
            'rule_id': self.rule_id,
            'rule_code': self.rule.rule_code if self.rule else None,
            'rule_name': self.rule.name if self.rule else None,
            'entity_type': self.entity_type,
            'entity_id': self.entity_id,
            'db_employee_id': self.entity_id,
            'employee_id': emp_code,
            'employee_name': emp_name,
            'defect_category': self.defect_category,
            'category': self.defect_category.capitalize() if self.defect_category else 'Validity',
            'description': rule_desc,
            'severity': self.severity.capitalize() if self.severity else 'Medium',
            'status': self.status,
            'assigned_to_id': self.assigned_to_id,
            'assigned_to_name': self.assigned_to.full_name if self.assigned_to else None,
            'resolution_notes': self.resolution_notes,
            'resolved_at': self.resolved_at.isoformat() if self.resolved_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }


class DefectHistory(db.Model):
    __tablename__ = 'defect_history'

    id = db.Column(db.Integer, primary_key=True)
    defect_id = db.Column(db.Integer, db.ForeignKey('data_defects.id', ondelete='CASCADE'), nullable=False, index=True)
    changed_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    old_status = db.Column(db.String(50), nullable=True)
    new_status = db.Column(db.String(50), nullable=False)
    comment = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    changed_by = db.relationship('User', foreign_keys=[changed_by_id])

    def to_dict(self):
        return {
            'id': self.id,
            'defect_id': self.defect_id,
            'changed_by_id': self.changed_by_id,
            'changed_by_name': self.changed_by.full_name if self.changed_by else 'System Auto',
            'old_status': self.old_status,
            'new_status': self.new_status,
            'comment': self.comment,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

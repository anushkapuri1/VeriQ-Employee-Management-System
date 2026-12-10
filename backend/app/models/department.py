from datetime import datetime, timezone
from app.models.base import db

class Department(db.Model):
    __tablename__ = 'departments'
    __table_args__ = (
        db.UniqueConstraint('company_id', 'name', name='uq_company_department_name'),
        db.UniqueConstraint('company_id', 'code', name='uq_company_department_code'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    name = db.Column(db.String(100), nullable=False, index=True)
    code = db.Column(db.String(20), nullable=False, index=True)
    description = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    employees = db.relationship('Employee', backref='department', lazy='dynamic')

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'name': self.name,
            'code': self.code,
            'description': self.description,
            'employee_count': self.employees.count() if hasattr(self, 'employees') else 0,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }

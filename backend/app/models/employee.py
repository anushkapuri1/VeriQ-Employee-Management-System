from datetime import datetime, timezone
from decimal import Decimal
from app.models.base import db
from app.models.enums import EmploymentStatus

class Employee(db.Model):
    __tablename__ = 'employees'
    __table_args__ = (
        db.UniqueConstraint('company_id', 'employee_id_number', name='uq_company_employee_id_num'),
        db.UniqueConstraint('company_id', 'email', name='uq_company_employee_email'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True, unique=True, index=True)
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id', ondelete='SET NULL'), nullable=True, index=True)
    
    employee_id_number = db.Column(db.String(50), nullable=False, index=True)
    first_name = db.Column(db.String(100), nullable=False)
    last_name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(255), nullable=False, index=True)
    phone = db.Column(db.String(50), nullable=True)
    phone_country = db.Column(db.String(50), nullable=True, default="US")
    is_phone_verified = db.Column(db.Boolean, default=False, nullable=False)
    
    employment_status = db.Column(db.String(50), nullable=False, default=EmploymentStatus.ACTIVE.value, index=True)
    is_approved = db.Column(db.Boolean, default=True, nullable=False)
    joining_date = db.Column(db.Date, nullable=False)
    base_salary = db.Column(db.Numeric(14, 2), nullable=False, default=Decimal('0.00'))
    currency = db.Column(db.String(10), nullable=False, default="USD")

    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    correction_requests = db.relationship('EmployeeCorrectionRequest', backref='employee', lazy='dynamic', cascade='all, delete-orphan')
    payroll_entries = db.relationship('PayrollEntry', backref='employee', lazy='dynamic', cascade='all, delete-orphan')
    payslips = db.relationship('Payslip', backref='employee', lazy='dynamic', cascade='all, delete-orphan')

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}".strip()

    @full_name.setter
    def full_name(self, value):
        if value:
            parts = value.strip().split(' ', 1)
            self.first_name = parts[0]
            self.last_name = parts[1] if len(parts) > 1 else 'Staff'
        else:
            self.first_name = ''
            self.last_name = ''

    @property
    def employee_id(self):
        return self.employee_id_number

    @employee_id.setter
    def employee_id(self, val):
        self.employee_id_number = val

    @property
    def status(self):
        return self.employment_status

    @status.setter
    def status(self, val):
        self.employment_status = val

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'user_id': self.user_id,
            'department_id': self.department_id,
            'department_name': self.department.name if self.department else None,
            'department_code': self.department.code if self.department else None,
            'employee_id': self.employee_id_number,
            'employee_id_number': self.employee_id_number,
            'first_name': self.first_name,
            'last_name': self.last_name,
            'full_name': self.full_name,
            'email': self.email,
            'phone': self.phone,
            'phone_country': self.phone_country,
            'is_phone_verified': self.is_phone_verified,
            'status': self.employment_status,
            'employment_status': self.employment_status,
            'is_approved': self.is_approved,
            'joining_date': self.joining_date.isoformat() if self.joining_date else None,
            'base_salary': float(self.base_salary) if self.base_salary is not None else 0.0,
            'currency': self.currency,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }

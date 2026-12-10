from datetime import datetime, timezone
from decimal import Decimal
from app.models.base import db
from app.models.enums import PayrollStatus, PaymentStatus

class SalaryComponent(db.Model):
    __tablename__ = 'salary_components'
    __table_args__ = (
        db.UniqueConstraint('company_id', 'name', name='uq_company_salary_component_name'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    name = db.Column(db.String(100), nullable=False)
    type = db.Column(db.String(20), nullable=False, default="allowance")  # 'allowance', 'deduction', 'basic'
    is_taxable = db.Column(db.Boolean, default=True, nullable=False)
    default_amount = db.Column(db.Numeric(12, 2), default=Decimal('0.00'), nullable=False)
    is_percentage = db.Column(db.Boolean, default=False, nullable=False)
    percentage_value = db.Column(db.Numeric(5, 2), default=Decimal('0.00'), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'name': self.name,
            'type': self.type,
            'is_taxable': self.is_taxable,
            'default_amount': float(self.default_amount) if self.default_amount is not None else 0.0,
            'is_percentage': self.is_percentage,
            'percentage_value': float(self.percentage_value) if self.percentage_value is not None else 0.0,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class PayrollPeriod(db.Model):
    __tablename__ = 'payroll_periods'
    __table_args__ = (
        db.UniqueConstraint('company_id', 'period_name', name='uq_company_payroll_period_name'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    period_name = db.Column(db.String(100), nullable=False, index=True)
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=False)
    status = db.Column(db.String(50), nullable=False, default=PayrollStatus.DRAFT.value, index=True)
    
    finalized_at = db.Column(db.DateTime(timezone=True), nullable=True)
    finalized_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    finalized_by = db.relationship('User', foreign_keys=[finalized_by_id])
    entries = db.relationship('PayrollEntry', backref='payroll_period', lazy='dynamic', cascade='all, delete-orphan')

    def to_dict(self):
        total_gross = sum((e.gross_salary for e in self.entries), Decimal('0.00')) if hasattr(self, 'entries') else Decimal('0.00')
        total_net = sum((e.net_salary for e in self.entries), Decimal('0.00')) if hasattr(self, 'entries') else Decimal('0.00')
        paid_count = sum(1 for e in self.entries if e.is_paid) if hasattr(self, 'entries') else 0
        entry_count = self.entries.count() if hasattr(self, 'entries') else 0

        return {
            'id': self.id,
            'company_id': self.company_id,
            'period_name': self.period_name,
            'name': self.period_name,
            'start_date': self.start_date.isoformat() if self.start_date else None,
            'end_date': self.end_date.isoformat() if self.end_date else None,
            'status': self.status,
            'finalized_at': self.finalized_at.isoformat() if self.finalized_at else None,
            'finalized_by_id': self.finalized_by_id,
            'finalized_by_name': self.finalized_by.full_name if self.finalized_by else None,
            'entry_count': entry_count,
            'paid_count': paid_count,
            'total_gross': float(total_gross),
            'total_net': float(total_net),
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class PayrollEntry(db.Model):
    __tablename__ = 'payroll_entries'
    __table_args__ = (
        db.UniqueConstraint('payroll_period_id', 'employee_id', name='uq_payroll_period_employee'),
    )

    id = db.Column(db.Integer, primary_key=True)
    payroll_period_id = db.Column(db.Integer, db.ForeignKey('payroll_periods.id', ondelete='CASCADE'), nullable=False, index=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False, index=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    
    base_pay = db.Column(db.Numeric(14, 2), default=Decimal('0.00'), nullable=False)
    total_allowances = db.Column(db.Numeric(14, 2), default=Decimal('0.00'), nullable=False)
    total_deductions = db.Column(db.Numeric(14, 2), default=Decimal('0.00'), nullable=False)
    gross_salary = db.Column(db.Numeric(14, 2), default=Decimal('0.00'), nullable=False)
    net_salary = db.Column(db.Numeric(14, 2), default=Decimal('0.00'), nullable=False)
    currency = db.Column(db.String(10), default="USD", nullable=False)
    
    status = db.Column(db.String(50), nullable=False, default="draft", index=True)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    adjustments = db.relationship('PayrollAdjustment', backref='payroll_entry', lazy='dynamic', cascade='all, delete-orphan')
    payslip = db.relationship('Payslip', backref='payroll_entry', uselist=False, cascade='all, delete-orphan')
    payment_records = db.relationship('PaymentStatusRecord', backref='payroll_entry', lazy='dynamic', cascade='all, delete-orphan')

    @property
    def payslip_number(self):
        return f"PAY-{self.payroll_period_id:04d}-{self.employee_id:04d}"

    @property
    def base_salary(self):
        return self.base_pay

    @base_salary.setter
    def base_salary(self, value):
        self.base_pay = value

    @property
    def latest_payment(self):
        return self.payment_records.order_by(PaymentStatusRecord.id.desc()).first()

    @property
    def is_paid(self):
        latest = self.latest_payment
        return latest and latest.payment_status == PaymentStatus.PAID.value

    def to_dict(self):
        latest_pay = self.latest_payment
        return {
            'id': self.id,
            'payroll_period_id': self.payroll_period_id,
            'period_name': self.payroll_period.period_name if self.payroll_period else None,
            'employee_id': self.employee_id,
            'employee_name': self.employee.full_name if self.employee else None,
            'employee_id_number': self.employee.employee_id_number if self.employee else None,
            'employee_code': self.employee.employee_id_number if self.employee else None,
            'department_name': self.employee.department.name if (self.employee and self.employee.department) else None,
            'company_id': self.company_id,
            'base_pay': float(self.base_pay) if self.base_pay is not None else 0.0,
            'base_salary': float(self.base_pay) if self.base_pay is not None else 0.0,
            'total_allowances': float(self.total_allowances) if self.total_allowances is not None else 0.0,
            'allowances': float(self.total_allowances) if self.total_allowances is not None else 0.0,
            'total_deductions': float(self.total_deductions) if self.total_deductions is not None else 0.0,
            'deductions': float(self.total_deductions) if self.total_deductions is not None else 0.0,
            'gross_salary': float(self.gross_salary) if self.gross_salary is not None else 0.0,
            'net_salary': float(self.net_salary) if self.net_salary is not None else 0.0,
            'currency': self.currency,
            'status': self.status,
            'payslip_number': f"PAY-{self.payroll_period_id:04d}-{self.employee_id:04d}",
            'payment_status': latest_pay.payment_status if latest_pay else PaymentStatus.UNPAID.value,
            'payment_date': latest_pay.payment_date.isoformat() if (latest_pay and latest_pay.payment_date) else None,
            'transaction_reference': latest_pay.transaction_reference if latest_pay else None,
            'has_payslip': self.payslip is not None,
            'payslip_id': self.payslip.id if self.payslip else None,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class PayrollAdjustment(db.Model):
    __tablename__ = 'payroll_adjustments'

    id = db.Column(db.Integer, primary_key=True)
    payroll_entry_id = db.Column(db.Integer, db.ForeignKey('payroll_entries.id', ondelete='CASCADE'), nullable=False, index=True)
    component_name = db.Column(db.String(100), nullable=False)
    amount = db.Column(db.Numeric(12, 2), nullable=False)
    type = db.Column(db.String(20), nullable=False, default="addition")  # 'addition' or 'deduction'
    reason = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'payroll_entry_id': self.payroll_entry_id,
            'component_name': self.component_name,
            'amount': float(self.amount) if self.amount is not None else 0.0,
            'type': self.type,
            'reason': self.reason,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class Payslip(db.Model):
    __tablename__ = 'payslips'
    __table_args__ = (
        db.UniqueConstraint('payslip_number', name='uq_payslip_number'),
    )

    id = db.Column(db.Integer, primary_key=True)
    payroll_entry_id = db.Column(db.Integer, db.ForeignKey('payroll_entries.id', ondelete='CASCADE'), nullable=False, unique=True, index=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False, index=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    
    payslip_number = db.Column(db.String(50), nullable=False, index=True)
    issue_date = db.Column(db.Date, nullable=False)
    gross_amount = db.Column(db.Numeric(14, 2), nullable=False)
    net_amount = db.Column(db.Numeric(14, 2), nullable=False)
    currency = db.Column(db.String(10), default="USD", nullable=False)
    breakdown_json = db.Column(db.JSON, nullable=True)
    status = db.Column(db.String(50), nullable=False, default="issued")  # 'issued', 'acknowledged'
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        entry = self.payroll_entry
        latest_pay = entry.latest_payment if entry else None
        period_name = entry.payroll_period.period_name if (entry and entry.payroll_period) else None
        return {
            'id': self.id,
            'payroll_entry_id': self.payroll_entry_id,
            'period_name': period_name,
            'employee_id': self.employee_id,
            'employee_name': self.employee.full_name if self.employee else None,
            'employee_id_number': self.employee.employee_id_number if self.employee else None,
            'employee_code': self.employee.employee_id_number if self.employee else None,
            'department_name': self.employee.department.name if (self.employee and self.employee.department) else None,
            'company_id': self.company_id,
            'company_name': self.employee.company.name if (self.employee and self.employee.company) else None,
            'payslip_number': self.payslip_number,
            'issue_date': self.issue_date.isoformat() if self.issue_date else None,
            'gross_amount': float(self.gross_amount) if self.gross_amount is not None else 0.0,
            'gross_salary': float(self.gross_amount) if self.gross_amount is not None else 0.0,
            'net_amount': float(self.net_amount) if self.net_amount is not None else 0.0,
            'net_salary': float(self.net_amount) if self.net_amount is not None else 0.0,
            'base_salary': float(entry.base_pay) if entry else 0.0,
            'allowances': float(entry.total_allowances) if entry else 0.0,
            'deductions': float(entry.total_deductions) if entry else 0.0,
            'currency': self.currency,
            'breakdown': self.breakdown_json,
            'status': self.status,
            'payment_status': latest_pay.payment_status if latest_pay else 'unpaid',
            'payment_reference': latest_pay.transaction_reference if latest_pay else None,
            'payment_date': latest_pay.payment_date.isoformat() if (latest_pay and latest_pay.payment_date) else None,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class PaymentStatusRecord(db.Model):
    __tablename__ = 'payment_status_records'

    id = db.Column(db.Integer, primary_key=True)
    payroll_entry_id = db.Column(db.Integer, db.ForeignKey('payroll_entries.id', ondelete='CASCADE'), nullable=False, index=True)
    payment_method = db.Column(db.String(50), default="Bank Transfer", nullable=False)
    payment_status = db.Column(db.String(50), default=PaymentStatus.UNPAID.value, nullable=False, index=True)
    transaction_reference = db.Column(db.String(100), nullable=True)
    payment_date = db.Column(db.DateTime(timezone=True), nullable=True)
    recorded_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    recorder = db.relationship('User', foreign_keys=[recorded_by_id])

    def to_dict(self):
        return {
            'id': self.id,
            'payroll_entry_id': self.payroll_entry_id,
            'payment_method': self.payment_method,
            'payment_status': self.payment_status,
            'transaction_reference': self.transaction_reference,
            'payment_date': self.payment_date.isoformat() if self.payment_date else None,
            'recorded_by_id': self.recorded_by_id,
            'recorded_by_name': self.recorder.full_name if self.recorder else None,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

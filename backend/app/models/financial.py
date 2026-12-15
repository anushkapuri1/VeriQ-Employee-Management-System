from datetime import datetime, timezone
from decimal import Decimal
from app.models.base import db
from app.utils.crypto import encrypt_sensitive, decrypt_sensitive, mask_account_number, mask_code


class SalaryStructure(db.Model):
    """Configurable, effective-dated company salary structure and statutory rate policy."""
    __tablename__ = 'salary_structures'
    __table_args__ = (
        db.UniqueConstraint('company_id', 'name', name='uq_company_salary_structure_name'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    currency = db.Column(db.String(10), nullable=False, default='INR')
    pay_frequency = db.Column(db.String(30), nullable=False, default='monthly')
    statutory_rules_json = db.Column(db.JSON, nullable=True, default=dict)
    effective_from = db.Column(db.Date, nullable=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    requires_tax_verification_notice = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'name': self.name,
            'currency': self.currency,
            'pay_frequency': self.pay_frequency,
            'statutory_rules': self.statutory_rules_json or {},
            'effective_from': self.effective_from.isoformat() if self.effective_from else None,
            'is_active': self.is_active,
            'tax_disclaimer': 'Statutory deduction percentages are company-configured and must be verified by qualified payroll/tax advisors.',
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class EmployeeSalaryRecord(db.Model):
    """Audit-tracked effective-dated compensation record per employee."""
    __tablename__ = 'employee_salary_records'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False, index=True)
    salary_structure_id = db.Column(db.Integer, db.ForeignKey('salary_structures.id', ondelete='SET NULL'), nullable=True)
    base_salary = db.Column(db.Numeric(14, 2), nullable=False, default=Decimal('0.00'))
    currency = db.Column(db.String(10), nullable=False, default='INR')
    effective_from = db.Column(db.Date, nullable=False)
    is_current = db.Column(db.Boolean, default=True, nullable=False, index=True)
    approval_request_id = db.Column(db.Integer, db.ForeignKey('approval_requests.id', ondelete='SET NULL'), nullable=True)
    approved_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    employee = db.relationship('Employee', foreign_keys=[employee_id])
    approved_by = db.relationship('User', foreign_keys=[approved_by_id])

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'employee_id': self.employee_id,
            'salary_structure_id': self.salary_structure_id,
            'base_salary': float(self.base_salary) if self.base_salary is not None else 0.0,
            'currency': self.currency,
            'effective_from': self.effective_from.isoformat() if self.effective_from else None,
            'is_current': self.is_current,
            'approval_request_id': self.approval_request_id,
            'approved_by_id': self.approved_by_id,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class EmployeeBankDetail(db.Model):
    """Fernet-encrypted banking credentials for authorized payroll settlement only."""
    __tablename__ = 'employee_bank_details'
    __table_args__ = (
        db.UniqueConstraint('company_id', 'employee_id', name='uq_company_emp_bank_detail'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False, index=True)

    account_holder_name = db.Column(db.String(150), nullable=False)
    bank_name = db.Column(db.String(150), nullable=False)
    account_number_encrypted = db.Column(db.Text, nullable=False)
    account_last4 = db.Column(db.String(8), nullable=False)
    routing_or_ifsc_encrypted = db.Column(db.Text, nullable=False)
    routing_masked = db.Column(db.String(40), nullable=False)
    account_type = db.Column(db.String(30), nullable=False, default='checking')
    currency = db.Column(db.String(10), nullable=False, default='INR')

    is_verified = db.Column(db.Boolean, default=False, nullable=False)
    updated_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    employee = db.relationship('Employee', foreign_keys=[employee_id])

    def set_sensitive_fields(self, account_number: str, routing_or_ifsc: str):
        clean_acct = (account_number or '').strip()
        clean_ifsc = (routing_or_ifsc or '').strip().upper()
        self.account_number_encrypted = encrypt_sensitive(clean_acct)
        self.account_last4 = clean_acct[-4:] if len(clean_acct) >= 4 else clean_acct
        self.routing_or_ifsc_encrypted = encrypt_sensitive(clean_ifsc)
        self.routing_masked = mask_code(clean_ifsc)

    def to_dict(self, include_unmasked: bool = False):
        data = {
            'id': self.id,
            'company_id': self.company_id,
            'employee_id': self.employee_id,
            'employee_name': self.employee.full_name if self.employee else None,
            'employee_id_number': self.employee.employee_id_number if self.employee else None,
            'account_holder_name': self.account_holder_name,
            'bank_name': self.bank_name,
            'account_number_masked': f"XXXXXX{self.account_last4}",
            'account_last4': self.account_last4,
            'routing_or_ifsc_masked': self.routing_masked,
            'account_type': self.account_type,
            'currency': self.currency,
            'is_verified': self.is_verified,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_unmasked:
            data['account_number'] = decrypt_sensitive(self.account_number_encrypted)
            data['routing_or_ifsc'] = decrypt_sensitive(self.routing_or_ifsc_encrypted)
        return data

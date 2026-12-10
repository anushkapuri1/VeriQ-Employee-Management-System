from datetime import datetime, timezone
from app.models.base import db
from app.models.enums import CompanyStatus, UserRole

class Company(db.Model):
    __tablename__ = 'companies'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(150), nullable=False, index=True)
    legal_name = db.Column(db.String(200), nullable=True)
    registration_number = db.Column(db.String(100), unique=True, nullable=True, index=True)
    tax_id = db.Column(db.String(100), nullable=True)
    status = db.Column(db.String(50), nullable=False, default=CompanyStatus.PENDING_REVIEW.value, index=True)
    industry = db.Column(db.String(100), nullable=True)
    country = db.Column(db.String(10), nullable=False, default="US")
    address = db.Column(db.Text, nullable=True)
    reviewed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    reviewed_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    review_notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    memberships = db.relationship('CompanyMembership', backref='company', lazy='dynamic', cascade='all, delete-orphan')
    departments = db.relationship('Department', backref='company', lazy='dynamic', cascade='all, delete-orphan')
    employees = db.relationship('Employee', backref='company', lazy='dynamic', cascade='all, delete-orphan')
    invitations = db.relationship('Invitation', backref='company', lazy='dynamic', cascade='all, delete-orphan')
    validation_runs = db.relationship('ValidationRun', backref='company', lazy='dynamic', cascade='all, delete-orphan')
    data_defects = db.relationship('DataDefect', backref='company', lazy='dynamic', cascade='all, delete-orphan')
    payroll_periods = db.relationship('PayrollPeriod', backref='company', lazy='dynamic', cascade='all, delete-orphan')
    audit_events = db.relationship('AuditEvent', backref='company', lazy='dynamic', cascade='all, delete-orphan')
    enrollment_history = db.relationship('CompanyEnrollmentHistory', backref='enrolled_company', lazy='dynamic', cascade='all, delete-orphan')
    approval_requests = db.relationship('ApprovalRequest', backref='company', lazy='dynamic', cascade='all, delete-orphan')
    approval_policies = db.relationship('ApprovalPolicy', backref='company', lazy='dynamic', cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'legal_name': self.legal_name,
            'registration_number': self.registration_number,
            'tax_id': self.tax_id,
            'status': self.status,
            'industry': self.industry,
            'country': self.country,
            'address': self.address,
            'reviewed_at': self.reviewed_at.isoformat() if self.reviewed_at else None,
            'reviewed_by_id': self.reviewed_by_id,
            'review_notes': self.review_notes,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }


class CompanyMembership(db.Model):
    __tablename__ = 'company_memberships'
    __table_args__ = (
        db.UniqueConstraint('user_id', 'company_id', name='uq_user_company_membership'),
    )

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    role = db.Column(db.String(50), nullable=False, default=UserRole.EMPLOYEE.value, index=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'company_id': self.company_id,
            'role': self.role,
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

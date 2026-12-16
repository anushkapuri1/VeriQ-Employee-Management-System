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

    # Industry & Organization Profile
    industry = db.Column(db.String(100), nullable=True, index=True)
    company_size = db.Column(db.String(50), nullable=True)
    company_size_category = db.Column(db.String(60), nullable=True)
    total_employee_count = db.Column(db.Integer, nullable=True)
    country = db.Column(db.String(50), nullable=False, default="India")
    state = db.Column(db.String(100), nullable=True)
    district = db.Column(db.String(120), nullable=True)
    city = db.Column(db.String(100), nullable=True)
    pincode = db.Column(db.String(20), nullable=True)
    address = db.Column(db.Text, nullable=True)
    company_address = db.Column(db.Text, nullable=True)
    official_email = db.Column(db.String(255), nullable=True)
    contact_number = db.Column(db.String(50), nullable=True)
    owner_name = db.Column(db.String(150), nullable=True)
    owner_email = db.Column(db.String(255), nullable=True)
    description = db.Column(db.Text, nullable=True)
    logo_url = db.Column(db.Text, nullable=True)
    website = db.Column(db.String(255), nullable=True)
    email_verified_at = db.Column(db.DateTime(timezone=True), nullable=True)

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
    industry_config = db.relationship('CompanyIndustryConfig', backref='company', uselist=False, cascade='all, delete-orphan')
    settings_record = db.relationship('CompanySettingsRecord', backref='company', uselist=False, cascade='all, delete-orphan')
    locations = db.relationship('CompanyLocation', backref='company', lazy='dynamic', cascade='all, delete-orphan')

    def get_workflow_statuses(self, admin_verified: bool = None, token_expired: bool = False):
        """Returns separated Email, Company, and Workspace lifecycle statuses."""
        is_verified = bool(self.email_verified_at) or bool(admin_verified)
        if is_verified:
            email_status = 'Verified'
        elif token_expired:
            email_status = 'Expired'
        else:
            email_status = 'Pending'

        if self.status in (CompanyStatus.ACTIVE.value, CompanyStatus.SUSPENDED.value, 'approved'):
            company_status = 'Approved'
        elif self.status == CompanyStatus.REJECTED.value:
            company_status = 'Rejected'
        else:
            company_status = 'Pending Review'

        if self.status == CompanyStatus.SUSPENDED.value:
            workspace_status = 'Suspended'
        elif self.status == CompanyStatus.ACTIVE.value and is_verified and company_status == 'Approved':
            workspace_status = 'Active'
        else:
            workspace_status = 'Inactive'

        return {
            'email': email_status,
            'company': company_status,
            'workspace': workspace_status,
        }

    def to_dict(self):
        statuses = self.get_workflow_statuses()
        return {
            'id': self.id,
            'name': self.name,
            'normalized_name': (self.name or '').lower().replace(' ', '-'),
            'legal_name': self.legal_name,
            'registration_number': self.registration_number or f"VRQ-REG-{self.id:04d}",
            'tax_id': self.tax_id,
            'status': self.status,
            'email_status': statuses['email'],
            'company_status': statuses['company'],
            'workspace_status': statuses['workspace'],
            'industry': self.industry or 'it_software',
            'company_size': self.company_size,
            'company_size_category': self.company_size_category or self.company_size,
            'total_employee_count': self.total_employee_count,
            'country': self.country,
            'state': self.state,
            'district': self.district,
            'city': self.city,
            'pincode': self.pincode,
            'address': self.address or self.company_address,
            'company_address': self.company_address or self.address,
            'official_email': self.official_email,
            'contact_number': self.contact_number,
            'owner_name': self.owner_name,
            'owner_email': self.owner_email,
            'description': self.description,
            'logo_url': self.logo_url,
            'website': self.website,
            'email_verified_at': self.email_verified_at.isoformat() if self.email_verified_at else None,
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
    custom_role_id = db.Column(db.Integer, db.ForeignKey('roles.id', ondelete='SET NULL'), nullable=True, index=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    custom_role = db.relationship('Role', foreign_keys=[custom_role_id])

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'company_id': self.company_id,
            'role': self.role,
            'custom_role_id': self.custom_role_id,
            'custom_role_name': self.custom_role.name if self.custom_role else None,
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

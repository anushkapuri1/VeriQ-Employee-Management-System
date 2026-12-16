from datetime import datetime, timezone
from app.models.base import db


class Industry(db.Model):
    """Normalized catalog of supported VeriQ organization industries."""
    __tablename__ = 'industries'

    id = db.Column(db.Integer, primary_key=True)
    key = db.Column(db.String(60), unique=True, nullable=False, index=True)
    label = db.Column(db.String(120), nullable=False)
    short_label = db.Column(db.String(60), nullable=True)
    description = db.Column(db.Text, nullable=True)
    badge_color = db.Column(db.String(20), nullable=False, default='#356AE6')
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    sort_order = db.Column(db.Integer, default=10, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    designations = db.relationship(
        'IndustryDesignation',
        backref='industry',
        lazy='dynamic',
        cascade='all, delete-orphan'
    )

    def to_dict(self):
        return {
            'id': self.id,
            'key': self.key,
            'label': self.label,
            'short_label': self.short_label,
            'description': self.description,
            'badge_color': self.badge_color,
            'is_active': self.is_active,
            'sort_order': self.sort_order,
        }


class IndustryDesignation(db.Model):
    """Suggested designations seeded per industry for dynamic universal registration."""
    __tablename__ = 'industry_designations'
    __table_args__ = (
        db.UniqueConstraint('industry_key', 'title', name='uq_industry_designation_title'),
    )

    id = db.Column(db.Integer, primary_key=True)
    industry_key = db.Column(db.String(60), db.ForeignKey('industries.key', ondelete='CASCADE'), nullable=False, index=True)
    title = db.Column(db.String(120), nullable=False)
    suggested_system_role = db.Column(db.String(50), nullable=False, default='EMPLOYEE')
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    sort_order = db.Column(db.Integer, default=10, nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'industry_key': self.industry_key,
            'title': self.title,
            'suggested_system_role': self.suggested_system_role,
            'is_active': self.is_active,
        }


class RegistrationRequest(db.Model):
    """Tracks every universal account registration submission across new companies and invitations."""
    __tablename__ = 'registration_requests'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='SET NULL'), nullable=True, index=True)
    invitation_id = db.Column(db.Integer, db.ForeignKey('invitations.id', ondelete='SET NULL'), nullable=True, index=True)

    registration_type = db.Column(db.String(30), nullable=False, index=True)  # 'new_company' | 'join_company'
    full_name = db.Column(db.String(150), nullable=False)
    email = db.Column(db.String(255), nullable=False, index=True)
    phone = db.Column(db.String(50), nullable=True)
    phone_country = db.Column(db.String(10), nullable=True, default='IN')

    selected_role_key = db.Column(db.String(60), nullable=False)
    selected_role_label = db.Column(db.String(120), nullable=False)
    user_designation = db.Column(db.String(150), nullable=True)
    industry_key = db.Column(db.String(60), nullable=False, index=True)
    custom_industry_name = db.Column(db.String(120), nullable=True)
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id', ondelete='SET NULL'), nullable=True)
    location_id = db.Column(db.Integer, db.ForeignKey('company_locations.id', ondelete='SET NULL'), nullable=True)
    employee_code = db.Column(db.String(50), nullable=True)
    employment_type = db.Column(db.String(40), nullable=True)
    team_name = db.Column(db.String(120), nullable=True)
    reporting_manager_name = db.Column(db.String(150), nullable=True)
    audit_scope = db.Column(db.String(150), nullable=True)

    # Structured Organization & Location Metadata
    company_size_category = db.Column(db.String(60), nullable=True)
    total_employee_count = db.Column(db.Integer, nullable=True)
    country = db.Column(db.String(80), nullable=True)
    state = db.Column(db.String(120), nullable=True)
    district = db.Column(db.String(120), nullable=True)
    city = db.Column(db.String(120), nullable=True)
    pincode = db.Column(db.String(20), nullable=True)
    company_address = db.Column(db.Text, nullable=True)

    status = db.Column(db.String(50), nullable=False, default='email_verification_pending', index=True)
    terms_accepted_at = db.Column(db.DateTime(timezone=True), nullable=True)
    ip_address = db.Column(db.String(64), nullable=True)
    metadata_json = db.Column(db.JSON, nullable=True)

    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    user = db.relationship('User', foreign_keys=[user_id])
    company = db.relationship('Company', foreign_keys=[company_id])
    invitation = db.relationship('Invitation', foreign_keys=[invitation_id])

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'company_id': self.company_id,
            'company_name': self.company.name if self.company else None,
            'invitation_id': self.invitation_id,
            'registration_type': self.registration_type,
            'full_name': self.full_name,
            'email': self.email,
            'phone': self.phone,
            'phone_country': self.phone_country,
            'selected_role_key': self.selected_role_key,
            'selected_role_label': self.selected_role_label,
            'user_designation': self.user_designation,
            'industry_key': self.industry_key,
            'custom_industry_name': self.custom_industry_name,
            'department_id': self.department_id,
            'location_id': self.location_id,
            'employee_code': self.employee_code,
            'employment_type': self.employment_type,
            'team_name': self.team_name,
            'reporting_manager_name': self.reporting_manager_name,
            'audit_scope': self.audit_scope,
            'company_size_category': self.company_size_category,
            'total_employee_count': self.total_employee_count,
            'country': self.country,
            'state': self.state,
            'district': self.district,
            'city': self.city,
            'pincode': self.pincode,
            'company_address': self.company_address,
            'status': self.status,
            'terms_accepted_at': self.terms_accepted_at.isoformat() if self.terms_accepted_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class UserDesignation(db.Model):
    """Stores a user's self-selected / custom designation separately from enforced system permissions."""
    __tablename__ = 'user_designations'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    selected_role_key = db.Column(db.String(60), nullable=False)
    selected_role_label = db.Column(db.String(120), nullable=False)
    designation_title = db.Column(db.String(150), nullable=False)
    industry_key = db.Column(db.String(60), nullable=False)
    is_custom = db.Column(db.Boolean, default=False, nullable=False)
    verified_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    verified_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'company_id': self.company_id,
            'selected_role_key': self.selected_role_key,
            'selected_role_label': self.selected_role_label,
            'designation_title': self.designation_title,
            'industry_key': self.industry_key,
            'is_custom': self.is_custom,
            'verified_by_id': self.verified_by_id,
            'verified_at': self.verified_at.isoformat() if self.verified_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class RoleAssignmentRequest(db.Model):
    """Pending review queue when a user selects a privileged or custom designation requiring admin mapping."""
    __tablename__ = 'role_assignment_requests'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    registration_request_id = db.Column(db.Integer, db.ForeignKey('registration_requests.id', ondelete='SET NULL'), nullable=True)

    requested_role_key = db.Column(db.String(60), nullable=False)
    requested_role_label = db.Column(db.String(120), nullable=False)
    requested_designation = db.Column(db.String(150), nullable=True)
    current_system_role = db.Column(db.String(50), nullable=False)
    proposed_system_role = db.Column(db.String(50), nullable=True)
    assigned_system_role = db.Column(db.String(50), nullable=True)
    assigned_custom_role_id = db.Column(db.Integer, db.ForeignKey('roles.id', ondelete='SET NULL'), nullable=True)

    status = db.Column(db.String(40), nullable=False, default='pending', index=True)  # 'pending' | 'approved' | 'rejected'
    reviewed_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    review_notes = db.Column(db.Text, nullable=True)
    reviewed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    user = db.relationship('User', foreign_keys=[user_id])
    reviewer = db.relationship('User', foreign_keys=[reviewed_by_id])
    assigned_custom_role = db.relationship('Role', foreign_keys=[assigned_custom_role_id])

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'user_name': self.user.full_name if self.user else None,
            'user_email': self.user.email if self.user else None,
            'company_id': self.company_id,
            'registration_request_id': self.registration_request_id,
            'requested_role_key': self.requested_role_key,
            'requested_role_label': self.requested_role_label,
            'requested_designation': self.requested_designation,
            'current_system_role': self.current_system_role,
            'proposed_system_role': self.proposed_system_role,
            'assigned_system_role': self.assigned_system_role,
            'assigned_custom_role_id': self.assigned_custom_role_id,
            'assigned_custom_role_name': self.assigned_custom_role.name if self.assigned_custom_role else None,
            'status': self.status,
            'reviewed_by_id': self.reviewed_by_id,
            'reviewer_name': self.reviewer.full_name if self.reviewer else None,
            'review_notes': self.review_notes,
            'reviewed_at': self.reviewed_at.isoformat() if self.reviewed_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class CompanyApproval(db.Model):
    """Normalized record of platform-level Super Admin review and decision per company registration."""
    __tablename__ = 'company_approvals'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), unique=True, nullable=False, index=True)
    registration_request_id = db.Column(db.Integer, db.ForeignKey('registration_requests.id', ondelete='SET NULL'), nullable=True)
    requested_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)

    status = db.Column(db.String(50), nullable=False, default='pending_review', index=True)
    reviewer_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    review_notes = db.Column(db.Text, nullable=True)
    decided_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    company = db.relationship('Company', foreign_keys=[company_id])
    reviewer = db.relationship('User', foreign_keys=[reviewer_id])

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'registration_request_id': self.registration_request_id,
            'requested_by_user_id': self.requested_by_user_id,
            'status': self.status,
            'reviewer_id': self.reviewer_id,
            'reviewer_email': self.reviewer.email if self.reviewer else None,
            'review_notes': self.review_notes,
            'decided_at': self.decided_at.isoformat() if self.decided_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

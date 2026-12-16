import hashlib
from datetime import datetime, timezone
from app.models.base import db
from app.models.enums import InvitationStatus, UserRole

class Invitation(db.Model):
    __tablename__ = 'invitations'
    __table_args__ = (
        db.Index('ix_invitations_company_email_status', 'company_id', 'email', 'status'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    email = db.Column(db.String(255), nullable=False, index=True)
    role = db.Column(db.String(50), nullable=False, default=UserRole.EMPLOYEE.value, index=True)
    designation = db.Column(db.String(150), nullable=True)
    intended_role_label = db.Column(db.String(120), nullable=True)
    custom_role_id = db.Column(db.Integer, db.ForeignKey('roles.id', ondelete='SET NULL'), nullable=True)
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id', ondelete='SET NULL'), nullable=True)
    location_id = db.Column(db.Integer, db.ForeignKey('company_locations.id', ondelete='SET NULL'), nullable=True)
    employee_code = db.Column(db.String(50), nullable=True)
    employment_type = db.Column(db.String(40), nullable=True)
    team_name = db.Column(db.String(120), nullable=True)
    reporting_manager_name = db.Column(db.String(150), nullable=True)
    audit_scope = db.Column(db.String(150), nullable=True)
    token_hash = db.Column(db.String(64), unique=True, nullable=False, index=True)
    raw_token = db.Column(db.String(100), nullable=True)
    status = db.Column(db.String(50), nullable=False, default=InvitationStatus.PENDING.value, index=True)
    max_uses = db.Column(db.Integer, nullable=False, default=1)
    use_count = db.Column(db.Integer, nullable=False, default=0)
    expires_at = db.Column(db.DateTime(timezone=True), nullable=False)
    created_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    accepted_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    creator = db.relationship('User', foreign_keys=[created_by_id])
    department = db.relationship('Department', foreign_keys=[department_id])
    location = db.relationship('CompanyLocation', foreign_keys=[location_id])

    @staticmethod
    def hash_token(token: str) -> str:
        return hashlib.sha256(token.encode('utf-8')).hexdigest()

    def is_valid(self) -> bool:
        now = datetime.now(timezone.utc)
        uses_ok = (self.use_count or 0) < (self.max_uses or 1)
        return self.status == InvitationStatus.PENDING.value and uses_ok and self.expires_at > now

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'company_name': self.company.name if self.company else None,
            'company_industry': self.company.industry if self.company else None,
            'email': self.email,
            'role': self.role,
            'designation': self.designation,
            'intended_role_label': self.intended_role_label,
            'custom_role_id': self.custom_role_id,
            'department_id': self.department_id,
            'department_name': self.department.name if self.department else None,
            'location_id': self.location_id,
            'location_name': self.location.name if self.location else None,
            'employee_code': self.employee_code,
            'employment_type': self.employment_type,
            'team_name': self.team_name,
            'reporting_manager_name': self.reporting_manager_name,
            'audit_scope': self.audit_scope,
            'status': self.status,
            'max_uses': self.max_uses,
            'use_count': self.use_count,
            'token': self.raw_token,
            'invitation_link': f"/accept-invitation?token={self.raw_token}" if self.raw_token else None,
            'expires_at': self.expires_at.isoformat() if self.expires_at else None,
            'created_by_id': self.created_by_id,
            'created_by_name': self.creator.full_name if self.creator else None,
            'accepted_at': self.accepted_at.isoformat() if self.accepted_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'is_valid': self.is_valid()
        }

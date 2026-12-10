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
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id', ondelete='SET NULL'), nullable=True)
    token_hash = db.Column(db.String(64), unique=True, nullable=False, index=True)
    raw_token = db.Column(db.String(100), nullable=True)
    status = db.Column(db.String(50), nullable=False, default=InvitationStatus.PENDING.value, index=True)
    expires_at = db.Column(db.DateTime(timezone=True), nullable=False)
    created_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    accepted_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    creator = db.relationship('User', foreign_keys=[created_by_id])
    department = db.relationship('Department', foreign_keys=[department_id])

    @staticmethod
    def hash_token(token: str) -> str:
        return hashlib.sha256(token.encode('utf-8')).hexdigest()

    def is_valid(self) -> bool:
        now = datetime.now(timezone.utc)
        return self.status == InvitationStatus.PENDING.value and self.expires_at > now

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'company_name': self.company.name if self.company else None,
            'email': self.email,
            'role': self.role,
            'department_id': self.department_id,
            'department_name': self.department.name if self.department else None,
            'status': self.status,
            'token': self.raw_token,
            'invitation_link': f"/accept-invitation?token={self.raw_token}" if self.raw_token else None,
            'expires_at': self.expires_at.isoformat() if self.expires_at else None,
            'created_by_id': self.created_by_id,
            'created_by_name': self.creator.full_name if self.creator else None,
            'accepted_at': self.accepted_at.isoformat() if self.accepted_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'is_valid': self.is_valid()
        }

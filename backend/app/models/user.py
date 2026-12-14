from datetime import datetime, timezone
import bcrypt
from flask_login import UserMixin
from app.models.base import db
from app.models.enums import UserRole

class User(UserMixin, db.Model):
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    full_name = db.Column(db.String(150), nullable=False)
    phone = db.Column(db.String(50), nullable=True, index=True)
    phone_country = db.Column(db.String(10), nullable=True, default="US")
    is_phone_verified = db.Column(db.Boolean, default=False, nullable=False)
    is_email_verified = db.Column(db.Boolean, default=False, nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    role = db.Column(db.String(50), nullable=False, default=UserRole.EMPLOYEE.value, index=True)
    registration_status = db.Column(db.String(50), nullable=False, default='active', index=True)
    selected_role_label = db.Column(db.String(120), nullable=True)
    user_designation = db.Column(db.String(150), nullable=True)
    terms_accepted_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    # Memberships and Relations
    memberships = db.relationship('CompanyMembership', backref='user', lazy='dynamic', cascade='all, delete-orphan')
    employee_profile = db.relationship('Employee', backref='user_account', uselist=False)
    email_verification_tokens = db.relationship('EmailVerificationToken', backref='user', lazy='dynamic', cascade='all, delete-orphan')
    password_reset_tokens = db.relationship('PasswordResetToken', backref='user', lazy='dynamic', cascade='all, delete-orphan')
    phone_verifications = db.relationship('PhoneVerificationRecord', backref='user', lazy='dynamic', cascade='all, delete-orphan')
    notifications = db.relationship('Notification', backref='user', lazy='dynamic', cascade='all, delete-orphan')

    def set_password(self, password: str):
        if not password or len(password) < 8:
            raise ValueError("Password must be at least 8 characters long.")
        salt = bcrypt.gensalt(rounds=12)
        self.password_hash = bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

    def check_password(self, password: str) -> bool:
        if not self.password_hash or not password:
            return False
        return bcrypt.checkpw(password.encode('utf-8'), self.password_hash.encode('utf-8'))

    @property
    def primary_membership(self):
        return self.memberships.filter_by(is_active=True).first()

    @property
    def primary_company_id(self):
        membership = self.primary_membership
        return membership.company_id if membership else None

    @property
    def company_id(self):
        return self.primary_company_id

    @property
    def primary_company(self):
        membership = self.primary_membership
        return membership.company if membership else None

    def get_permissions(self):
        from app.services.rbac_service import RBACService
        return RBACService.get_user_permissions(self)

    def has_permission(self, permission_code: str) -> bool:
        return permission_code in self.get_permissions()

    def get_id(self):
        return str(self.id)

    def to_dict(self, include_sensitive=False):
        comp = self.primary_company
        membership = self.primary_membership
        ind_cfg = comp.industry_config if comp and hasattr(comp, 'industry_config') else None
        return {
            'id': self.id,
            'email': self.email,
            'full_name': self.full_name,
            'phone': self.phone,
            'phone_country': self.phone_country,
            'is_phone_verified': self.is_phone_verified,
            'is_email_verified': self.is_email_verified,
            'is_active': self.is_active,
            'role': self.role,
            'registration_status': self.registration_status,
            'selected_role_label': self.selected_role_label,
            'user_designation': self.user_designation,
            'terms_accepted_at': self.terms_accepted_at.isoformat() if self.terms_accepted_at else None,
            'custom_role_id': membership.custom_role_id if membership else None,
            'custom_role_name': membership.custom_role.name if (membership and membership.custom_role) else None,
            'permissions': self.get_permissions(),
            'company_id': self.primary_company_id,
            'primary_company_id': self.primary_company_id,
            'company_name': comp.name if comp else None,
            'company_status': comp.status if comp else None,
            'company_industry': ind_cfg.industry_key if ind_cfg else (comp.industry if comp else None),
            'company_industry_label': ind_cfg.industry_label if ind_cfg else None,
            'company_logo_url': comp.logo_url if comp else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }

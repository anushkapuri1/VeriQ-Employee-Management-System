from datetime import datetime, timezone
from app.models.base import db


class Permission(db.Model):
    __tablename__ = 'permissions'

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(100), unique=True, nullable=False, index=True)
    name = db.Column(db.String(150), nullable=False)
    module = db.Column(db.String(80), nullable=False, index=True)
    description = db.Column(db.Text, nullable=True)

    def to_dict(self):
        return {
            'id': self.id,
            'code': self.code,
            'name': self.name,
            'module': self.module,
            'description': self.description,
        }


class Role(db.Model):
    __tablename__ = 'roles'
    __table_args__ = (
        db.UniqueConstraint('company_id', 'code', name='uq_company_role_code'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=True, index=True)
    code = db.Column(db.String(80), nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    description = db.Column(db.Text, nullable=True)
    is_system = db.Column(db.Boolean, default=False, nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    role_permissions = db.relationship('RolePermission', backref='role', lazy='dynamic', cascade='all, delete-orphan')

    def to_dict(self):
        perms = [rp.permission.code for rp in self.role_permissions.all() if rp.permission]
        return {
            'id': self.id,
            'company_id': self.company_id,
            'code': self.code,
            'name': self.name,
            'description': self.description,
            'is_system': self.is_system,
            'is_active': self.is_active,
            'permissions': perms,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class RolePermission(db.Model):
    __tablename__ = 'role_permissions'
    __table_args__ = (
        db.UniqueConstraint('role_id', 'permission_id', name='uq_role_permission'),
    )

    id = db.Column(db.Integer, primary_key=True)
    role_id = db.Column(db.Integer, db.ForeignKey('roles.id', ondelete='CASCADE'), nullable=False, index=True)
    permission_id = db.Column(db.Integer, db.ForeignKey('permissions.id', ondelete='CASCADE'), nullable=False, index=True)

    permission = db.relationship('Permission')


class UserPermission(db.Model):
    """Explicit per-user permission grants/revocations within a company (e.g. granting financial access explicitly)."""
    __tablename__ = 'user_permissions'
    __table_args__ = (
        db.UniqueConstraint('company_id', 'user_id', 'permission_id', name='uq_company_user_permission'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    permission_id = db.Column(db.Integer, db.ForeignKey('permissions.id', ondelete='CASCADE'), nullable=False, index=True)
    granted = db.Column(db.Boolean, default=True, nullable=False)
    granted_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    permission = db.relationship('Permission')

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'user_id': self.user_id,
            'permission_code': self.permission.code if self.permission else None,
            'permission_name': self.permission.name if self.permission else None,
            'granted': self.granted,
            'granted_by_id': self.granted_by_id,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

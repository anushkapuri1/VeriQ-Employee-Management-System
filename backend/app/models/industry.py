from datetime import datetime, timezone
from app.models.base import db


class CompanyIndustryConfig(db.Model):
    """Stores active industry template and customizable workspace module settings per company."""
    __tablename__ = 'company_industry_configs'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), unique=True, nullable=False, index=True)
    industry_key = db.Column(db.String(60), nullable=False, default='it_software', index=True)
    industry_label = db.Column(db.String(100), nullable=False, default='IT & Software')

    enabled_modules_json = db.Column(db.JSON, nullable=False, default=list)
    terminology_json = db.Column(db.JSON, nullable=False, default=dict)
    custom_fields_json = db.Column(db.JSON, nullable=False, default=list)
    approval_rules_json = db.Column(db.JSON, nullable=False, default=dict)
    payroll_policy_json = db.Column(db.JSON, nullable=False, default=dict)
    report_config_json = db.Column(db.JSON, nullable=False, default=dict)

    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'industry_key': self.industry_key,
            'industry_label': self.industry_label,
            'enabled_modules': self.enabled_modules_json or [],
            'terminology': self.terminology_json or {},
            'custom_fields': self.custom_fields_json or [],
            'approval_rules': self.approval_rules_json or {},
            'payroll_policy': self.payroll_policy_json or {},
            'report_config': self.report_config_json or {},
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class CompanySettingsRecord(db.Model):
    """Persistent PostgreSQL storage for validation policies, TQM preferences, and quality targets."""
    __tablename__ = 'company_settings'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), unique=True, nullable=False, index=True)
    validation_rules_json = db.Column(db.JSON, nullable=False, default=dict)
    tqm_settings_json = db.Column(db.JSON, nullable=False, default=dict)
    quality_targets_json = db.Column(db.JSON, nullable=False, default=dict)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'validation_rules': self.validation_rules_json or {},
            'tqm_settings': self.tqm_settings_json or {},
            'quality_targets': self.quality_targets_json or {},
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class CompanyLocation(db.Model):
    """Multi-industry operational units: Offices, Retail Stores, Hospital Wings, Plants, Warehouses, Branches, Project Sites."""
    __tablename__ = 'company_locations'
    __table_args__ = (
        db.UniqueConstraint('company_id', 'code', name='uq_company_location_code'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    name = db.Column(db.String(150), nullable=False, index=True)
    code = db.Column(db.String(40), nullable=False, index=True)
    location_type = db.Column(db.String(60), nullable=False, default='office')  # store, branch, plant, site, warehouse, campus, wing, office
    city = db.Column(db.String(100), nullable=True)
    state = db.Column(db.String(100), nullable=True)
    address = db.Column(db.Text, nullable=True)
    manager_employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='SET NULL', use_alter=True, name='fk_location_manager_emp'), nullable=True)
    capacity = db.Column(db.Integer, nullable=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    is_archived = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    employees = db.relationship('Employee', foreign_keys='Employee.location_id', backref='location', lazy='dynamic')

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'name': self.name,
            'code': self.code,
            'location_type': self.location_type,
            'city': self.city,
            'state': self.state,
            'address': self.address,
            'manager_employee_id': self.manager_employee_id,
            'capacity': self.capacity,
            'employee_count': self.employees.filter_by(is_archived=False).count() if hasattr(self, 'employees') else 0,
            'is_active': self.is_active,
            'is_archived': self.is_archived,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

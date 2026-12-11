from datetime import datetime, timezone
from decimal import Decimal
from app.models.base import db


class Skill(db.Model):
    __tablename__ = 'skills'
    __table_args__ = (
        db.UniqueConstraint('company_id', 'name', name='uq_company_skill_name'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    name = db.Column(db.String(100), nullable=False, index=True)
    category = db.Column(db.String(80), nullable=False, default='Technical')
    industry_key = db.Column(db.String(60), nullable=True, index=True)
    description = db.Column(db.Text, nullable=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    employee_skills = db.relationship('EmployeeSkill', backref='skill', lazy='dynamic', cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'name': self.name,
            'category': self.category,
            'industry_key': self.industry_key,
            'description': self.description,
            'is_active': self.is_active,
            'employee_count': self.employee_skills.count() if hasattr(self, 'employee_skills') else 0,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class EmployeeSkill(db.Model):
    __tablename__ = 'employee_skills'
    __table_args__ = (
        db.UniqueConstraint('employee_id', 'skill_id', name='uq_employee_skill'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False, index=True)
    skill_id = db.Column(db.Integer, db.ForeignKey('skills.id', ondelete='CASCADE'), nullable=False, index=True)
    proficiency_level = db.Column(db.Integer, nullable=False, default=3)  # 1=Beginner .. 5=Expert
    years_experience = db.Column(db.Numeric(4, 1), nullable=True, default=Decimal('0.0'))
    is_verified = db.Column(db.Boolean, default=False, nullable=False)
    verified_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    verified_at = db.Column(db.DateTime(timezone=True), nullable=True)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'employee_id': self.employee_id,
            'employee_name': self.employee.full_name if self.employee else None,
            'skill_id': self.skill_id,
            'skill_name': self.skill.name if self.skill else None,
            'skill_category': self.skill.category if self.skill else None,
            'proficiency_level': self.proficiency_level,
            'years_experience': float(self.years_experience) if self.years_experience is not None else 0.0,
            'is_verified': self.is_verified,
            'verified_at': self.verified_at.isoformat() if self.verified_at else None,
            'notes': self.notes,
        }


class EmployeeCertification(db.Model):
    __tablename__ = 'certifications'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False, index=True)
    title = db.Column(db.String(160), nullable=False)
    issuing_authority = db.Column(db.String(150), nullable=False)
    credential_id = db.Column(db.String(100), nullable=True)
    category = db.Column(db.String(60), nullable=False, default='Technical')  # Technical, Medical, Safety, Compliance, Training
    issued_date = db.Column(db.Date, nullable=True)
    expiry_date = db.Column(db.Date, nullable=True)
    verification_status = db.Column(db.String(40), nullable=False, default='pending')  # pending, verified, expired
    verified_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'employee_id': self.employee_id,
            'employee_name': self.employee.full_name if self.employee else None,
            'title': self.title,
            'issuing_authority': self.issuing_authority,
            'credential_id': self.credential_id,
            'category': self.category,
            'issued_date': self.issued_date.isoformat() if self.issued_date else None,
            'expiry_date': self.expiry_date.isoformat() if self.expiry_date else None,
            'verification_status': self.verification_status,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class ProjectTeam(db.Model):
    __tablename__ = 'project_teams'
    __table_args__ = (
        db.UniqueConstraint('company_id', 'code', name='uq_company_team_code'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id', ondelete='SET NULL'), nullable=True, index=True)
    location_id = db.Column(db.Integer, db.ForeignKey('company_locations.id', ondelete='SET NULL'), nullable=True, index=True)
    name = db.Column(db.String(150), nullable=False, index=True)
    code = db.Column(db.String(40), nullable=False, index=True)
    team_type = db.Column(db.String(60), nullable=False, default='project_team')  # project_team, floor_team, ward_team, production_crew, site_crew
    team_leader_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='SET NULL'), nullable=True, index=True)
    status = db.Column(db.String(40), nullable=False, default='active')
    description = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    team_leader = db.relationship('Employee', foreign_keys=[team_leader_id])
    memberships = db.relationship('TeamMembership', backref='team', lazy='dynamic', cascade='all, delete-orphan')
    assignments = db.relationship('WorkAssignment', backref='team', lazy='dynamic', cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'department_id': self.department_id,
            'location_id': self.location_id,
            'name': self.name,
            'code': self.code,
            'team_type': self.team_type,
            'team_leader_id': self.team_leader_id,
            'team_leader_name': self.team_leader.full_name if self.team_leader else None,
            'status': self.status,
            'description': self.description,
            'member_count': self.memberships.filter_by(is_active=True).count() if hasattr(self, 'memberships') else 0,
            'open_assignments': self.assignments.filter(WorkAssignment.status != 'completed').count() if hasattr(self, 'assignments') else 0,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class TeamMembership(db.Model):
    __tablename__ = 'team_memberships'
    __table_args__ = (
        db.UniqueConstraint('team_id', 'employee_id', name='uq_team_employee_member'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    team_id = db.Column(db.Integer, db.ForeignKey('project_teams.id', ondelete='CASCADE'), nullable=False, index=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False, index=True)
    member_role = db.Column(db.String(80), nullable=False, default='Member')
    allocation_pct = db.Column(db.Integer, nullable=False, default=100)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    joined_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    employee = db.relationship('Employee')

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'team_id': self.team_id,
            'team_name': self.team.name if self.team else None,
            'employee_id': self.employee_id,
            'employee_name': self.employee.full_name if self.employee else None,
            'employee_designation': self.employee.designation if self.employee else None,
            'member_role': self.member_role,
            'allocation_pct': self.allocation_pct,
            'is_active': self.is_active,
            'joined_at': self.joined_at.isoformat() if self.joined_at else None,
        }


class WorkAssignment(db.Model):
    __tablename__ = 'work_assignments'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    team_id = db.Column(db.Integer, db.ForeignKey('project_teams.id', ondelete='SET NULL'), nullable=True, index=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False, index=True)
    location_id = db.Column(db.Integer, db.ForeignKey('company_locations.id', ondelete='SET NULL'), nullable=True, index=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    priority = db.Column(db.String(30), nullable=False, default='medium')  # low, medium, high, critical
    status = db.Column(db.String(40), nullable=False, default='assigned', index=True)  # assigned, in_progress, review, completed, blocked
    due_date = db.Column(db.Date, nullable=True)
    estimated_hours = db.Column(db.Numeric(6, 2), nullable=True, default=Decimal('8.00'))
    assigned_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    employee = db.relationship('Employee')

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'team_id': self.team_id,
            'team_name': self.team.name if self.team else None,
            'employee_id': self.employee_id,
            'employee_name': self.employee.full_name if self.employee else None,
            'location_id': self.location_id,
            'title': self.title,
            'description': self.description,
            'priority': self.priority,
            'status': self.status,
            'due_date': self.due_date.isoformat() if self.due_date else None,
            'estimated_hours': float(self.estimated_hours) if self.estimated_hours is not None else 0.0,
            'assigned_by_id': self.assigned_by_id,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class Shift(db.Model):
    __tablename__ = 'shifts'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    location_id = db.Column(db.Integer, db.ForeignKey('company_locations.id', ondelete='SET NULL'), nullable=True, index=True)
    name = db.Column(db.String(100), nullable=False)
    shift_type = db.Column(db.String(40), nullable=False, default='general')  # day, night, rotational, general
    start_time = db.Column(db.String(10), nullable=False, default='09:00')
    end_time = db.Column(db.String(10), nullable=False, default='18:00')
    weekly_offs = db.Column(db.String(60), nullable=False, default='Sat,Sun')
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    location = db.relationship('CompanyLocation')

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'location_id': self.location_id,
            'location_name': self.location.name if self.location else None,
            'name': self.name,
            'shift_type': self.shift_type,
            'start_time': self.start_time,
            'end_time': self.end_time,
            'weekly_offs': self.weekly_offs,
            'is_active': self.is_active,
        }


class ShiftAllocation(db.Model):
    __tablename__ = 'shift_allocations'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    shift_id = db.Column(db.Integer, db.ForeignKey('shifts.id', ondelete='CASCADE'), nullable=False, index=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False, index=True)
    location_id = db.Column(db.Integer, db.ForeignKey('company_locations.id', ondelete='SET NULL'), nullable=True, index=True)
    effective_from = db.Column(db.Date, nullable=False)
    effective_to = db.Column(db.Date, nullable=True)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    shift = db.relationship('Shift')
    employee = db.relationship('Employee')
    location = db.relationship('CompanyLocation')

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'shift_id': self.shift_id,
            'shift_name': self.shift.name if self.shift else None,
            'shift_type': self.shift.shift_type if self.shift else None,
            'start_time': self.shift.start_time if self.shift else None,
            'end_time': self.shift.end_time if self.shift else None,
            'employee_id': self.employee_id,
            'employee_name': self.employee.full_name if self.employee else None,
            'location_id': self.location_id,
            'location_name': self.location.name if self.location else None,
            'effective_from': self.effective_from.isoformat() if self.effective_from else None,
            'effective_to': self.effective_to.isoformat() if self.effective_to else None,
            'notes': self.notes,
        }


class AttendanceRecord(db.Model):
    __tablename__ = 'attendance'
    __table_args__ = (
        db.UniqueConstraint('company_id', 'employee_id', 'work_date', name='uq_emp_work_date'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False, index=True)
    location_id = db.Column(db.Integer, db.ForeignKey('company_locations.id', ondelete='SET NULL'), nullable=True, index=True)
    shift_id = db.Column(db.Integer, db.ForeignKey('shifts.id', ondelete='SET NULL'), nullable=True)
    work_date = db.Column(db.Date, nullable=False, index=True)
    check_in = db.Column(db.DateTime(timezone=True), nullable=True)
    check_out = db.Column(db.DateTime(timezone=True), nullable=True)
    status = db.Column(db.String(30), nullable=False, default='present', index=True)  # present, absent, late, half_day, wfh, on_leave
    overtime_hours = db.Column(db.Numeric(5, 2), nullable=False, default=Decimal('0.00'))
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    employee = db.relationship('Employee')
    location = db.relationship('CompanyLocation')
    shift = db.relationship('Shift')

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'employee_id': self.employee_id,
            'employee_name': self.employee.full_name if self.employee else None,
            'employee_id_number': self.employee.employee_id_number if self.employee else None,
            'location_id': self.location_id,
            'location_name': self.location.name if self.location else None,
            'shift_id': self.shift_id,
            'shift_name': self.shift.name if self.shift else None,
            'work_date': self.work_date.isoformat() if self.work_date else None,
            'check_in': self.check_in.isoformat() if self.check_in else None,
            'check_out': self.check_out.isoformat() if self.check_out else None,
            'status': self.status,
            'overtime_hours': float(self.overtime_hours) if self.overtime_hours is not None else 0.0,
            'notes': self.notes,
        }


class HolidayCalendar(db.Model):
    __tablename__ = 'holiday_calendars'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    location_id = db.Column(db.Integer, db.ForeignKey('company_locations.id', ondelete='SET NULL'), nullable=True)
    holiday_date = db.Column(db.Date, nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    is_optional = db.Column(db.Boolean, default=False, nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'location_id': self.location_id,
            'holiday_date': self.holiday_date.isoformat() if self.holiday_date else None,
            'name': self.name,
            'is_optional': self.is_optional,
        }


class LeaveType(db.Model):
    __tablename__ = 'leave_types'
    __table_args__ = (
        db.UniqueConstraint('company_id', 'code', name='uq_company_leave_code'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    name = db.Column(db.String(80), nullable=False)
    code = db.Column(db.String(20), nullable=False)
    annual_quota = db.Column(db.Numeric(5, 1), nullable=False, default=Decimal('12.0'))
    is_paid = db.Column(db.Boolean, default=True, nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'name': self.name,
            'code': self.code,
            'annual_quota': float(self.annual_quota),
            'is_paid': self.is_paid,
        }


class LeaveBalance(db.Model):
    __tablename__ = 'leave_balances'
    __table_args__ = (
        db.UniqueConstraint('employee_id', 'leave_type_id', 'year', name='uq_emp_leave_year'),
    )

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False, index=True)
    leave_type_id = db.Column(db.Integer, db.ForeignKey('leave_types.id', ondelete='CASCADE'), nullable=False, index=True)
    year = db.Column(db.Integer, nullable=False, default=2026)
    allocated_days = db.Column(db.Numeric(5, 1), nullable=False, default=Decimal('12.0'))
    used_days = db.Column(db.Numeric(5, 1), nullable=False, default=Decimal('0.0'))

    leave_type = db.relationship('LeaveType')

    def to_dict(self):
        alloc = float(self.allocated_days)
        used = float(self.used_days)
        return {
            'id': self.id,
            'employee_id': self.employee_id,
            'leave_type_id': self.leave_type_id,
            'leave_type_name': self.leave_type.name if self.leave_type else None,
            'leave_type_code': self.leave_type.code if self.leave_type else None,
            'year': self.year,
            'allocated_days': alloc,
            'used_days': used,
            'remaining_days': round(max(0.0, alloc - used), 1),
        }


class LeaveRequest(db.Model):
    __tablename__ = 'leave_requests'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False, index=True)
    leave_type_id = db.Column(db.Integer, db.ForeignKey('leave_types.id', ondelete='CASCADE'), nullable=False, index=True)
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=False)
    total_days = db.Column(db.Numeric(5, 1), nullable=False, default=Decimal('1.0'))
    reason = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(30), nullable=False, default='pending', index=True)  # pending, approved, rejected, cancelled
    reviewed_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    review_notes = db.Column(db.Text, nullable=True)
    reviewed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    employee = db.relationship('Employee')
    leave_type = db.relationship('LeaveType')
    reviewer = db.relationship('User', foreign_keys=[reviewed_by_id])

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'employee_id': self.employee_id,
            'employee_name': self.employee.full_name if self.employee else None,
            'leave_type_id': self.leave_type_id,
            'leave_type_name': self.leave_type.name if self.leave_type else None,
            'start_date': self.start_date.isoformat() if self.start_date else None,
            'end_date': self.end_date.isoformat() if self.end_date else None,
            'total_days': float(self.total_days),
            'reason': self.reason,
            'status': self.status,
            'reviewed_by_id': self.reviewed_by_id,
            'reviewer_name': self.reviewer.full_name if self.reviewer else None,
            'review_notes': self.review_notes,
            'reviewed_at': self.reviewed_at.isoformat() if self.reviewed_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class EmployeeDocument(db.Model):
    __tablename__ = 'employee_documents'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    employee_id = db.Column(db.Integer, db.ForeignKey('employees.id', ondelete='CASCADE'), nullable=False, index=True)
    doc_type = db.Column(db.String(60), nullable=False, default='ID_Proof')
    file_name = db.Column(db.String(255), nullable=False)
    stored_path = db.Column(db.String(500), nullable=False)
    mime_type = db.Column(db.String(100), nullable=True)
    file_size = db.Column(db.Integer, nullable=False, default=0)
    verification_status = db.Column(db.String(30), nullable=False, default='pending')  # pending, verified, rejected
    uploaded_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'employee_id': self.employee_id,
            'doc_type': self.doc_type,
            'file_name': self.file_name,
            'mime_type': self.mime_type,
            'file_size': self.file_size,
            'verification_status': self.verification_status,
            'uploaded_by_id': self.uploaded_by_id,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

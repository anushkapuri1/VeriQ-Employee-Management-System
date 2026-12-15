from app.models.base import db
from app.models.enums import UserRole
from app.models.rbac import Permission, Role, RolePermission, UserPermission


PERMISSION_CATALOG = [
    # Core Workspace & Executive
    ('dashboard.view', 'View Executive Dashboard', 'Dashboard', 'Access company overview analytics'),
    ('company.settings.view', 'View Company & Industry Settings', 'Settings', 'View company profile and industry config'),
    ('company.settings.manage', 'Manage Company & Workspace Config', 'Settings', 'Modify company settings, industry modules, custom fields & approval policies'),
    ('roles.manage', 'Manage Custom Roles & Permissions', 'RBAC', 'Create custom roles and assign user permissions'),
    ('users.invite', 'Invite Team Members', 'Users', 'Send invitations to HR managers, accountants, and employees'),
    ('users.manage', 'Manage Users & Roles', 'Users', 'Modify user role assignments and active states'),

    # Workforce & Organization
    ('employees.view', 'View Employee Directory', 'Employees', 'Read employee profiles within the company'),
    ('employees.manage', 'Manage Employee Records (HR)', 'Employees', 'Create/update non-financial employee records (subject to approval policies)'),
    ('employees.archive', 'Archive / Offboard Employees', 'Employees', 'Offboard employees cleanly with audit retention'),
    ('employee.personal.read', 'Read Employee Personal Details', 'Employees', 'Read non-financial employee contact and organization details'),
    ('employee.personal.update', 'Update Employee Personal Details', 'Employees', 'Update non-financial employee profile attributes'),
    ('departments.view', 'View Departments', 'Departments', 'View departmental hierarchy'),
    ('departments.manage', 'Manage Departments', 'Departments', 'Create, edit, and delete departments'),
    ('locations.view', 'View Locations / Stores / Sites', 'Locations', 'View branches, stores, plants, sites, or offices'),
    ('locations.manage', 'Manage Locations / Stores / Sites', 'Locations', 'Create and update company operational locations'),

    # Strict Financial & Banking Security (Accountant-default / Deny-by-default for others)
    ('employee.salary.read', 'Read Employee Salary', 'Financial', 'View employee salary figures (restricted from HR/Admin by default)'),
    ('employee.salary.update', 'Update Employee Salary', 'Financial', 'Execute approved salary revisions'),
    ('employee.bank.read', 'Read Employee Bank Details', 'Financial', 'View employee bank account details (masked/unmasked per scope)'),
    ('employee.bank.update', 'Update Employee Bank Details', 'Financial', 'Maintain employee settlement bank accounts'),
    ('payroll.read', 'Read Payroll Periods & Breakdown', 'Payroll', 'View payroll calculations and period registers'),
    ('payroll.view', 'View Payroll Workspace', 'Payroll', 'Access payroll UI workspace (requires financial scope)'),
    ('payroll.process', 'Prepare & Calculate Payroll', 'Payroll', 'Create periods, add components/adjustments, run calculations'),
    ('payroll.approve', 'Approve & Finalize Payroll', 'Payroll', 'Authorize payroll batches and record official payment confirmations'),
    ('payslip.read', 'Read Employee Payslips', 'Payroll', 'View employee payslip documents'),
    ('payslip.generate', 'Generate Payslips', 'Payroll', 'Issue and finalize employee payslips'),
    ('payroll.export', 'Export Financial Payroll Reports', 'Payroll', 'Export confidential payroll & bank CSV reports'),
    ('payslips.own', 'View Own Payslips', 'Payroll', 'Access strictly own finalized payslips'),

    # Four-Eyes Approvals
    ('approvals.view', 'View Approval Requests', 'Approvals', 'View pending and historical change requests'),
    ('approvals.decide', 'Approve / Reject Change Requests', 'Approvals', 'Final four-eyes maker-checker authorization authority'),

    # Data Quality & TQM
    ('validation.run', 'Execute Validation Lab', 'Validation', 'Run data quality checks across workforce records'),
    ('defects.manage', 'Manage Data Defects & Corrections', 'Defects', 'Triage defects, approve employee corrections, revalidate'),
    ('tqm.manage', 'Manage TQM Studio', 'TQM', 'Manage PDCA cycles, Fishbone analyses, Pareto & Kaizen initiatives'),

    # Attendance, Shifts & Leaves
    ('attendance.own', 'Own Check-in / Leave Request', 'Attendance', 'Mark daily check-in/out and request leave'),
    ('attendance.manage', 'Manage Attendance, Shifts & Leaves', 'Attendance', 'Manage duty rosters, overtime, holidays & approve leave requests'),

    # Industry Operations (Teams, Skills, Certifications, Work Allocation)
    ('teams.view', 'View Teams & Work Allocation', 'IndustryOps', 'View project teams, floor/ward crews & work assignments'),
    ('teams.manage', 'Manage Teams & Work Allocation', 'IndustryOps', 'Create project teams, assign team leaders & allocate work'),
    ('skills.view', 'View Skills & Certifications', 'IndustryOps', 'View skills matrix and safety/compliance certifications'),
    ('skills.manage', 'Manage Skills & Certifications', 'IndustryOps', 'Add skills catalogue, verify proficiency & compliance certificates'),

    # Governance & Reporting
    ('audit.view', 'View Company Audit Trail', 'Audit', 'Inspect company audit logs and system health'),
    ('reports.view', 'View & Export Reports', 'Reports', 'Generate and export authorized non-financial reports'),
    ('corrections.own', 'Submit Profile Correction Request', 'SelfService', 'Submit personal correction requests'),
]

FINANCIAL_PERMISSION_CODES = {
    'employee.salary.read', 'employee.salary.update',
    'employee.bank.read', 'employee.bank.update',
    'payroll.read', 'payroll.view', 'payroll.process', 'payroll.approve',
    'payslip.read', 'payslip.generate', 'payroll.export',
}

ALL_COMPANY_ADMIN_PERMS = [
    code for code, *_ in PERMISSION_CATALOG
    if code != 'corrections.own' and code not in FINANCIAL_PERMISSION_CODES
]
OWNER_PERMS = [
    'dashboard.view', 'company.settings.view', 'company.settings.manage',
    'roles.manage', 'users.invite', 'users.manage',
    'employees.view', 'employee.personal.read', 'departments.view', 'locations.view',
    'approvals.view', 'approvals.decide',
    'tqm.manage', 'audit.view', 'reports.view',
    'teams.view', 'skills.view', 'attendance.own'
]
HR_MANAGER_PERMS = [
    'dashboard.view', 'company.settings.view', 'users.invite',
    'employees.view', 'employees.manage', 'employees.archive',
    'employee.personal.read', 'employee.personal.update',
    'departments.view', 'departments.manage',
    'locations.view', 'locations.manage',
    'approvals.view', 'validation.run', 'defects.manage', 'tqm.manage',
    'attendance.own', 'attendance.manage',
    'teams.view', 'teams.manage', 'skills.view', 'skills.manage',
    'audit.view', 'reports.view'
]
ACCOUNTANT_PERMS = [
    'dashboard.view', 'company.settings.view',
    'employee.personal.read',
    'employee.salary.read', 'employee.salary.update',
    'employee.bank.read', 'employee.bank.update',
    'payroll.read', 'payroll.view', 'payroll.process', 'payroll.approve',
    'payslip.read', 'payslip.generate', 'payroll.export',
    'reports.view', 'audit.view'
]
EMPLOYEE_PERMS = [
    'payslips.own', 'attendance.own', 'corrections.own', 'skills.view', 'teams.view'
]

DEFAULT_BASE_ROLE_MAP = {
    UserRole.COMPANY_OWNER.value: OWNER_PERMS,
    UserRole.COMPANY_ADMIN.value: ALL_COMPANY_ADMIN_PERMS,
    UserRole.HR_MANAGER.value: HR_MANAGER_PERMS,
    UserRole.ACCOUNTANT.value: ACCOUNTANT_PERMS,
    UserRole.EMPLOYEE.value: EMPLOYEE_PERMS,
}

# Predefined industry-friendly custom role templates companies can customize or assign
CUSTOM_ROLE_TEMPLATES = [
    {
        'code': 'PROJECT_MANAGER',
        'name': 'Project Manager / Tech Lead',
        'description': 'Manages IT project teams, work allocation, skills verification, and team attendance.',
        'permissions': ['dashboard.view', 'employees.view', 'departments.view', 'teams.view', 'teams.manage', 'skills.view', 'skills.manage', 'attendance.own', 'attendance.manage', 'reports.view']
    },
    {
        'code': 'STORE_MANAGER',
        'name': 'Store / Shift Supervisor',
        'description': 'Manages store staff allocation, shift schedules, attendance, overtime, and store reports.',
        'permissions': ['dashboard.view', 'employees.view', 'locations.view', 'teams.view', 'teams.manage', 'attendance.own', 'attendance.manage', 'reports.view']
    },
    {
        'code': 'NURSING_SUPERVISOR',
        'name': 'Nursing / Duty Supervisor',
        'description': 'Manages hospital duty rosters, day/night shifts, clinician availability, and training records.',
        'permissions': ['dashboard.view', 'employees.view', 'departments.view', 'locations.view', 'teams.view', 'teams.manage', 'skills.view', 'skills.manage', 'attendance.own', 'attendance.manage', 'reports.view']
    },
    {
        'code': 'DEPARTMENT_HEAD',
        'name': 'Department Head (HOD)',
        'description': 'Monitors department workforce, approves leave, and reviews department data quality & TQM.',
        'permissions': ['dashboard.view', 'employees.view', 'departments.view', 'attendance.own', 'attendance.manage', 'skills.view', 'tqm.manage', 'reports.view']
    },
]


class RBACService:
    @classmethod
    def ensure_permissions_seeded(cls):
        existing = {p.code: p for p in Permission.query.all()}
        created = False
        for code, name, module, desc in PERMISSION_CATALOG:
            if code not in existing:
                db.session.add(Permission(code=code, name=name, module=module, description=desc))
                created = True
        if created:
            db.session.commit()

    @classmethod
    def seed_company_custom_roles(cls, company_id: int):
        """Creates default customizable role templates for a company if not already present."""
        cls.ensure_permissions_seeded()
        perm_by_code = {p.code: p for p in Permission.query.all()}

        for tpl in CUSTOM_ROLE_TEMPLATES:
            role = Role.query.filter_by(company_id=company_id, code=tpl['code']).first()
            if not role:
                role = Role(
                    company_id=company_id,
                    code=tpl['code'],
                    name=tpl['name'],
                    description=tpl['description'],
                    is_system=False,
                    is_active=True
                )
                db.session.add(role)
                db.session.flush()
                for pcode in tpl['permissions']:
                    perm = perm_by_code.get(pcode)
                    if perm:
                        db.session.add(RolePermission(role_id=role.id, permission_id=perm.id))
        db.session.commit()

    @classmethod
    def get_user_permissions(cls, user) -> list:
        if not user:
            return []
        role = (user.role or '').upper()
        if role == UserRole.SUPER_ADMIN.value:
            return ['platform.manage', 'platform.companies.review', 'platform.activity.view', 'platform.health.view']

        base_perms = set(DEFAULT_BASE_ROLE_MAP.get(role, []))
        membership = user.primary_membership
        if membership and membership.custom_role_id and membership.custom_role and membership.custom_role.is_active:
            custom_perms = [
                rp.permission.code
                for rp in membership.custom_role.role_permissions.all()
                if rp.permission
            ]
            if role == UserRole.CUSTOM.value:
                base_perms = set(custom_perms)
            else:
                base_perms.update(custom_perms)

        # Apply explicit per-user grants/revocations (e.g. granting financial access to a specific Company Admin)
        if membership:
            overrides = UserPermission.query.filter_by(
                company_id=membership.company_id,
                user_id=user.id
            ).all()
            for ov in overrides:
                if ov.permission:
                    if ov.granted:
                        base_perms.add(ov.permission.code)
                    else:
                        base_perms.discard(ov.permission.code)

        return sorted(base_perms)

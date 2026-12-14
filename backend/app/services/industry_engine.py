from datetime import datetime, timezone
from decimal import Decimal
from app.models.base import db
from app.models.industry import CompanyIndustryConfig, CompanyLocation, CompanySettingsRecord
from app.models.department import Department
from app.models.workforce_ops import Skill, Shift, LeaveType
from app.services.rbac_service import RBACService


# All 10 Supported Industries with Real Modules, Terminology, Custom Fields & Defaults
INDUSTRY_TEMPLATES = {
    'it_software': {
        'key': 'it_software',
        'label': 'IT & Software',
        'short_label': 'IT & Tech',
        'badge_color': '#356AE6',
        'description': 'Software engineering organizations, product teams, project allocation, technical skill matrices, and certifications.',
        'terminology': {
            'unit_singular': 'Office / Hub',
            'unit_plural': 'Offices & Hubs',
            'department_label': 'Technical Departments',
            'worker_label': 'Engineers & Staff',
            'team_label': 'Project Teams',
            'work_label': 'Work Allocation',
            'skills_label': 'Skills & Certifications',
            'shift_label': 'Work Shifts & WFH',
            'role_examples': ['Project Manager', 'Software Developer', 'QA Engineer', 'UI/UX Designer', 'DevOps Engineer', 'Technical Lead', 'Business Analyst'],
        },
        'default_modules': ['employees', 'departments', 'locations', 'teams', 'skills', 'certifications', 'work_allocation', 'attendance_leave', 'approvals', 'validation_lab', 'defects', 'payroll', 'tqm', 'audit', 'reports'],
        'default_departments': [
            ('Engineering & Core Platform', 'ENG', 'Backend, API & Systems Engineering'),
            ('Frontend & UI/UX Design', 'UIUX', 'Web Applications, Product Design & Accessibility'),
            ('Quality Assurance & DevOps', 'QAD', 'Automation Testing, CI/CD & Cloud Infrastructure'),
            ('Data, AI & Analytics', 'DATA', 'Data Engineering, ML Pipelines & Business Intelligence'),
        ],
        'default_skills': [
            ('Python', 'Backend'), ('Java', 'Backend'), ('C', 'Systems'), ('C++', 'Systems'),
            ('JavaScript', 'Frontend'), ('React', 'Frontend'), ('Node.js', 'Backend'),
            ('SQL', 'Database'), ('PostgreSQL', 'Database'), ('AI/ML', 'Data Science'),
            ('Cloud', 'Infrastructure'), ('DevOps', 'Infrastructure'), ('Testing', 'Quality'), ('UI/UX', 'Design')
        ],
        'custom_fields': [
            {'key': 'primary_tech_stack', 'label': 'Primary Tech Stack', 'type': 'text', 'required': False},
            {'key': 'engineering_grade', 'label': 'Engineering Level (L1-L6)', 'type': 'text', 'required': False},
            {'key': 'work_mode', 'label': 'Default Work Mode (Hybrid/Remote/Onsite)', 'type': 'text', 'required': False},
        ],
        'default_shifts': [('General Tech Shift', 'general', '09:30', '18:30', 'Sat,Sun')],
        'location_type': 'office',
        'dashboard_widgets': ['it_workload_overview', 'team_utilization', 'top_technical_skills', 'certification_expiry', 'data_accuracy', 'pending_approvals'],
    },
    'retail': {
        'key': 'retail',
        'label': 'Shopping Mall / Retail',
        'short_label': 'Retail & Mall',
        'badge_color': '#138A83',
        'description': 'Multi-store shopping malls, cashiers, sales executives, floor shift scheduling, and overtime tracking.',
        'terminology': {
            'unit_singular': 'Store / Outlet',
            'unit_plural': 'Stores & Outlets',
            'department_label': 'Store Departments',
            'worker_label': 'Cashiers & Sales Staff',
            'team_label': 'Floor & Store Teams',
            'work_label': 'Counter & Floor Allocation',
            'skills_label': 'Retail Training & POS Certs',
            'shift_label': 'Store Shifts & Overtime',
            'role_examples': ['Mall Manager', 'Store Manager', 'Cashier', 'Sales Executive', 'Security Supervisor', 'Housekeeping Supervisor', 'Inventory Manager'],
        },
        'default_modules': ['employees', 'departments', 'locations', 'teams', 'skills', 'work_allocation', 'shifts', 'attendance_leave', 'overtime', 'approvals', 'validation_lab', 'defects', 'payroll', 'tqm', 'audit', 'reports'],
        'default_departments': [
            ('Store Floor & Sales', 'SALES', 'Retail floor sales executives & customer advisors'),
            ('Checkout & Cashier Operations', 'CASH', 'POS billing counters & cash reconciliation'),
            ('Inventory & Merchandising', 'INV', 'Stock replenishment & visual merchandising'),
            ('Mall Security & Housekeeping', 'SEC', 'Facility security, loss prevention & maintenance'),
        ],
        'default_skills': [('POS Billing Terminal', 'Retail Ops'), ('Customer Merchandising', 'Sales'), ('Inventory Cycle Count', 'Inventory'), ('Loss Prevention', 'Security')],
        'custom_fields': [
            {'key': 'assigned_counter_no', 'label': 'POS Counter / Zone', 'type': 'text', 'required': False},
            {'key': 'floor_section', 'label': 'Mall Floor / Section', 'type': 'text', 'required': False},
        ],
        'default_shifts': [
            ('Morning Store Shift', 'day', '09:00', '17:00', 'Tue'),
            ('Evening Peak Shift', 'day', '13:30', '21:30', 'Wed'),
        ],
        'location_type': 'store',
        'dashboard_widgets': ['store_headcount', 'shift_coverage', 'overtime_hours', 'attendance_today', 'data_accuracy', 'pending_approvals'],
    },
    'healthcare': {
        'key': 'healthcare',
        'label': 'Healthcare / Hospital',
        'short_label': 'Healthcare',
        'badge_color': '#0EA5E9',
        'description': 'Hospitals & clinics managing doctors, nurses, nursing supervisors, day/night duty rosters & clinical credentials (no patient records).',
        'terminology': {
            'unit_singular': 'Hospital Wing / Clinic',
            'unit_plural': 'Wings & Clinics',
            'department_label': 'Medical Departments',
            'worker_label': 'Doctors, Nurses & Clinical Staff',
            'team_label': 'Ward & Care Teams',
            'work_label': 'Hospital Staff Allocation',
            'skills_label': 'Clinical Credentials & Training',
            'shift_label': 'Duty Roster & Day/Night Shifts',
            'role_examples': ['Hospital Administrator', 'Medical Superintendent', 'Nursing Superintendent', 'Doctor', 'Nurse', 'Lab Technician', 'Pharmacist', 'Duty Manager'],
        },
        'default_modules': ['employees', 'departments', 'locations', 'teams', 'skills', 'certifications', 'work_allocation', 'shifts', 'attendance_leave', 'approvals', 'validation_lab', 'defects', 'payroll', 'tqm', 'audit', 'reports'],
        'default_departments': [
            ('General Medicine & ICU', 'ICU', 'Attending physicians, critical care nurses & duty officers'),
            ('Nursing & Ward Operations', 'NURS', 'Ward nursing supervisors and inpatient nursing staff'),
            ('Diagnostics & Laboratory', 'DIAG', 'Pathology technicians and diagnostic imaging specialists'),
            ('Hospital Pharmacy & Admin', 'PHRM', 'Clinical pharmacy & hospital operations support'),
        ],
        'default_skills': [('BLS / ACLS Life Support', 'Clinical'), ('ICU Critical Care', 'Nursing'), ('Triage & Emergency Protocol', 'Clinical'), ('HIPAA & Clinical Hygiene', 'Compliance')],
        'custom_fields': [
            {'key': 'medical_registration_no', 'label': 'Medical / Nursing Council Reg No.', 'type': 'text', 'required': True},
            {'key': 'clinical_specialization', 'label': 'Clinical Specialization', 'type': 'text', 'required': False},
            {'key': 'availability_status', 'label': 'On-Call Availability', 'type': 'text', 'required': False},
        ],
        'default_shifts': [
            ('Day Duty Roster', 'day', '07:00', '19:00', 'Sun'),
            ('Night Duty Roster', 'night', '19:00', '07:00', 'Mon'),
        ],
        'location_type': 'wing',
        'dashboard_widgets': ['duty_roster_coverage', 'staff_availability', 'certification_expiry', 'shift_coverage', 'data_accuracy', 'pending_approvals'],
    },
    'hospitality': {
        'key': 'hospitality',
        'label': 'Hotel / Hospitality',
        'short_label': 'Hospitality',
        'badge_color': '#F59E0B',
        'description': 'Hotels & resorts managing front office, housekeeping, F&B service, kitchen/chefs, banquet teams & rotational shifts.',
        'terminology': {
            'unit_singular': 'Property / Wing',
            'unit_plural': 'Properties & Wings',
            'department_label': 'Hotel Departments',
            'worker_label': 'Hospitality Staff',
            'team_label': 'Service & Banquet Teams',
            'work_label': 'Floor & Banquet Allocation',
            'skills_label': 'Service & Food Safety Certs',
            'shift_label': 'Rotational Shifts',
            'role_examples': ['General Manager', 'Front Office Manager', 'Housekeeping Manager', 'Executive Chef', 'Restaurant Manager', 'Guest Relations Executive', 'Banquet Manager'],
        },
        'default_modules': ['employees', 'departments', 'locations', 'teams', 'skills', 'work_allocation', 'shifts', 'attendance_leave', 'overtime', 'approvals', 'validation_lab', 'defects', 'payroll', 'tqm', 'audit', 'reports'],
        'default_departments': [
            ('Front Office & Concierge', 'FO', 'Check-in, guest relations and concierge services'),
            ('Housekeeping & Room Care', 'HK', 'Guest room standards, laundry and floor supervision'),
            ('Kitchen & Culinary', 'KIT', 'Executive chefs, sous chefs & kitchen operations'),
            ('Restaurant & Banquet Events', 'FNB', 'Fine dining service and banquet event staff'),
        ],
        'default_skills': [('FSSAI Food Safety', 'Compliance'), ('Guest Relations & PMS', 'Front Office'), ('Banquet Floor Service', 'F&B')],
        'custom_fields': [
            {'key': 'service_zone', 'label': 'Assigned Hotel Zone / Outlet', 'type': 'text', 'required': False},
            {'key': 'food_safety_cert', 'label': 'Food Safety Certificate ID', 'type': 'text', 'required': False},
        ],
        'default_shifts': [
            ('Morning Hospitality Shift', 'day', '06:30', '15:00', 'Wed'),
            ('Evening Banquet Shift', 'rotational', '14:30', '23:00', 'Thu'),
        ],
        'location_type': 'wing',
        'dashboard_widgets': ['shift_coverage', 'attendance_today', 'overtime_hours', 'location_headcount', 'data_accuracy', 'pending_approvals'],
    },
    'manufacturing': {
        'key': 'manufacturing',
        'label': 'Manufacturing / Factory',
        'short_label': 'Manufacturing',
        'badge_color': '#EA580C',
        'description': 'Factories & industrial plants managing production lines, machine operators, shifts, overtime & safety certifications.',
        'terminology': {
            'unit_singular': 'Plant / Line',
            'unit_plural': 'Plants & Production Lines',
            'department_label': 'Production Departments',
            'worker_label': 'Operators & Technicians',
            'team_label': 'Production Line Crews',
            'work_label': 'Production Allocation',
            'skills_label': 'Safety Training & Machine Certs',
            'shift_label': 'Plant Shifts & Overtime',
            'role_examples': ['Plant Manager', 'Production Manager', 'Production Supervisor', 'Machine Operator', 'Quality Control Manager', 'Maintenance Engineer', 'Safety Officer'],
        },
        'default_modules': ['employees', 'departments', 'locations', 'teams', 'skills', 'certifications', 'work_allocation', 'shifts', 'attendance_leave', 'overtime', 'approvals', 'validation_lab', 'defects', 'payroll', 'tqm', 'audit', 'reports'],
        'default_departments': [
            ('Assembly & Production', 'PROD', 'Main manufacturing floor & assembly lines'),
            ('Quality Control & Inspection', 'QC', 'Six Sigma / TQM inspection and defect containment'),
            ('Plant Maintenance', 'MAINT', 'Preventive machinery upkeep & calibration'),
            ('Industrial Safety (EHS)', 'EHS', 'Workplace safety compliance & PPE audits'),
        ],
        'default_skills': [('CNC Machine Operation', 'Production'), ('OSHA Industrial Safety', 'Safety'), ('ISO-9001 Quality Check', 'Quality')],
        'custom_fields': [
            {'key': 'machine_line_code', 'label': 'Assigned Machine / Assembly Line', 'type': 'text', 'required': False},
            {'key': 'safety_badge_no', 'label': 'Safety Clearance Badge No.', 'type': 'text', 'required': False},
        ],
        'default_shifts': [
            ('Shift A (Morning Plant)', 'day', '06:00', '14:00', 'Sun'),
            ('Shift B (Afternoon Plant)', 'day', '14:00', '22:00', 'Sun'),
            ('Shift C (Night Plant)', 'night', '22:00', '06:00', 'Sun'),
        ],
        'location_type': 'plant',
        'dashboard_widgets': ['location_headcount', 'shift_coverage', 'overtime_hours', 'certification_expiry', 'data_accuracy', 'pending_approvals'],
    },
    'education': {
        'key': 'education',
        'label': 'Education / School / College',
        'short_label': 'Education',
        'badge_color': '#8B5CF6',
        'description': 'Schools, colleges & universities managing academic departments, faculty, HODs, lab assistants & training records.',
        'terminology': {
            'unit_singular': 'Campus / Block',
            'unit_plural': 'Campuses & Blocks',
            'department_label': 'Academic Departments',
            'worker_label': 'Faculty, Teachers & Staff',
            'team_label': 'Academic Committees',
            'work_label': 'Course & Lab Allocation',
            'skills_label': 'Qualifications & FDP Training',
            'shift_label': 'Campus Sessions & Leaves',
            'role_examples': ['Principal', 'Director', 'Academic Coordinator', 'HOD', 'Teacher', 'Professor', 'Lab Assistant', 'Librarian'],
        },
        'default_modules': ['employees', 'departments', 'locations', 'teams', 'skills', 'certifications', 'work_allocation', 'attendance_leave', 'approvals', 'validation_lab', 'defects', 'payroll', 'tqm', 'audit', 'reports'],
        'default_departments': [
            ('Computer Science & IT', 'CS', 'Faculty, professors & computer lab assistants'),
            ('Management & Commerce', 'MGMT', 'Business studies faculty & academic coordinators'),
            ('Science & Research Labs', 'SCI', 'Laboratory instructors & research supervisors'),
            ('Administration & Library', 'ADM', 'Registrar office, examination cell & librarians'),
        ],
        'default_skills': [('Academic Pedagogy & FDP', 'Teaching'), ('Lab Safety & Equipment', 'Laboratory'), ('Accreditation Audit Prep', 'Governance')],
        'custom_fields': [
            {'key': 'highest_qualification', 'label': 'Highest Academic Degree (PhD/M.Tech/B.Ed)', 'type': 'text', 'required': False},
            {'key': 'subject_specialization', 'label': 'Subject / Lab Specialization', 'type': 'text', 'required': False},
        ],
        'default_shifts': [('Campus Day Session', 'general', '08:30', '16:30', 'Sun')],
        'location_type': 'campus',
        'dashboard_widgets': ['location_headcount', 'attendance_today', 'certification_expiry', 'data_accuracy', 'pending_approvals'],
    },
    'banking': {
        'key': 'banking',
        'label': 'Banking / Finance',
        'short_label': 'Banking',
        'badge_color': '#0284C7',
        'description': 'Banks & financial institutions managing branch networks, branch transfers, compliance certifications & payroll.',
        'terminology': {
            'unit_singular': 'Branch',
            'unit_plural': 'Branches',
            'department_label': 'Banking Divisions',
            'worker_label': 'Branch Officers & Staff',
            'team_label': 'Branch Desks',
            'work_label': 'Branch Allocation & Transfers',
            'skills_label': 'Compliance & KYC/AML Certs',
            'shift_label': 'Branch Hours & Attendance',
            'role_examples': ['Branch Manager', 'Relationship Officer', 'Compliance Auditor', 'Teller', 'Credit Analyst'],
        },
        'default_modules': ['employees', 'departments', 'locations', 'skills', 'certifications', 'work_allocation', 'attendance_leave', 'approvals', 'validation_lab', 'defects', 'payroll', 'tqm', 'audit', 'reports'],
        'default_departments': [
            ('Retail Branch Banking', 'RBB', 'Customer tellers & branch relationship officers'),
            ('Credit, Loans & Risk', 'RISK', 'Underwriting & credit evaluation'),
            ('Regulatory Compliance & KYC', 'COMP', 'AML, KYC and RBI/statutory audits'),
        ],
        'default_skills': [('AML / KYC Compliance', 'Compliance'), ('NISM Certification', 'Finance'), ('Core Banking Operations', 'Operations')],
        'custom_fields': [
            {'key': 'compliance_cert_id', 'label': 'KYC / NISM Compliance ID', 'type': 'text', 'required': False},
            {'key': 'branch_code', 'label': 'Home Branch IFSC / Code', 'type': 'text', 'required': False},
        ],
        'default_shifts': [('Banking Hours Shift', 'general', '09:30', '17:30', 'Sun')],
        'location_type': 'branch',
        'dashboard_widgets': ['location_headcount', 'certification_expiry', 'attendance_today', 'data_accuracy', 'pending_approvals'],
    },
    'logistics': {
        'key': 'logistics',
        'label': 'Logistics / Warehouse',
        'short_label': 'Logistics',
        'badge_color': '#059669',
        'description': 'Supply chain warehouses managing dispatch teams, drivers, delivery staff, shift rosters & overtime.',
        'terminology': {
            'unit_singular': 'Warehouse / Hub',
            'unit_plural': 'Warehouses & Hubs',
            'department_label': 'Logistics Divisions',
            'worker_label': 'Warehouse & Delivery Staff',
            'team_label': 'Dispatch Crews',
            'work_label': 'Route & Dock Allocation',
            'skills_label': 'Fleet Licenses & Safety Certs',
            'shift_label': 'Hub Shifts & Overtime',
            'role_examples': ['Warehouse Manager', 'Dispatch Lead', 'Fleet Driver', 'Delivery Associate', 'Forklift Operator'],
        },
        'default_modules': ['employees', 'departments', 'locations', 'teams', 'skills', 'certifications', 'work_allocation', 'shifts', 'attendance_leave', 'overtime', 'approvals', 'validation_lab', 'defects', 'payroll', 'tqm', 'audit', 'reports'],
        'default_departments': [
            ('Inbound & Receiving Dock', 'INB', 'Unloading, inspection & inventory put-away'),
            ('Outbound Dispatch & Fleet', 'OUT', 'Last-mile delivery drivers & route dispatch'),
            ('Warehouse Safety & Quality', 'WHS', 'Forklift compliance & dock quality control'),
        ],
        'default_skills': [('Heavy Commercial License', 'Fleet'), ('Forklift Certified', 'Warehouse'), ('Hazardous Goods Safety', 'Safety')],
        'custom_fields': [
            {'key': 'driving_license_no', 'label': 'Commercial Driving / Forklift License', 'type': 'text', 'required': False},
            {'key': 'assigned_route_zone', 'label': 'Assigned Delivery Route / Bay', 'type': 'text', 'required': False},
        ],
        'default_shifts': [
            ('Day Dispatch Shift', 'day', '07:00', '16:00', 'Sun'),
            ('Night Linehaul Shift', 'night', '21:00', '06:00', 'Mon'),
        ],
        'location_type': 'warehouse',
        'dashboard_widgets': ['location_headcount', 'shift_coverage', 'overtime_hours', 'attendance_today', 'data_accuracy', 'pending_approvals'],
    },
    'construction': {
        'key': 'construction',
        'label': 'Construction',
        'short_label': 'Construction',
        'badge_color': '#B45309',
        'description': 'Construction firms managing project sites, site supervisors, civil engineers, labour workforce, contractors & wage safety.',
        'terminology': {
            'unit_singular': 'Project Site',
            'unit_plural': 'Project Sites',
            'department_label': 'Engineering & Trade Units',
            'worker_label': 'Engineers, Supervisors & Crew',
            'team_label': 'Site Crews',
            'work_label': 'Site Allocation',
            'skills_label': 'Trade Skills & Safety Training',
            'shift_label': 'Site Shifts & Attendance',
            'role_examples': ['Site Supervisor', 'Civil Engineer', 'Safety Officer', 'Contractor Lead', 'Skilled Technician'],
        },
        'default_modules': ['employees', 'departments', 'locations', 'teams', 'skills', 'certifications', 'work_allocation', 'shifts', 'attendance_leave', 'overtime', 'approvals', 'validation_lab', 'defects', 'payroll', 'tqm', 'audit', 'reports'],
        'default_departments': [
            ('Civil & Structural Engineering', 'CIV', 'Site engineers, surveyors & structural leads'),
            ('Site Operations & Contractors', 'SITE', 'Site supervisors, skilled trades & contractor crews'),
            ('Site EHS & Safety Compliance', 'SAFE', 'PPE verification, scaffolding safety & inspections'),
        ],
        'default_skills': [('Site PPE & Scaffolding Safety', 'Safety'), ('Structural QA Inspection', 'Engineering'), ('Heavy Equipment Rigging', 'Trade')],
        'custom_fields': [
            {'key': 'contractor_agency', 'label': 'Contractor / Subcontractor Name', 'type': 'text', 'required': False},
            {'key': 'safety_card_no', 'label': 'Site Safety Card ID', 'type': 'text', 'required': False},
        ],
        'default_shifts': [('Day Construction Shift', 'day', '07:30', '17:30', 'Sun')],
        'location_type': 'site',
        'dashboard_widgets': ['location_headcount', 'attendance_today', 'certification_expiry', 'overtime_hours', 'data_accuracy', 'pending_approvals'],
    },
    'other': {
        'key': 'other',
        'label': 'Other / General Enterprise',
        'short_label': 'Enterprise',
        'badge_color': '#475569',
        'description': 'Flexible multi-purpose workspace configurable across custom departments, locations, teams, attendance, and payroll.',
        'terminology': {
            'unit_singular': 'Location / Office',
            'unit_plural': 'Locations & Offices',
            'department_label': 'Departments',
            'worker_label': 'Employees',
            'team_label': 'Teams',
            'work_label': 'Work Allocation',
            'skills_label': 'Skills & Certifications',
            'shift_label': 'Shifts & Attendance',
            'role_examples': ['Department Head', 'Team Lead', 'Operations Specialist'],
        },
        'default_modules': ['employees', 'departments', 'locations', 'teams', 'skills', 'work_allocation', 'attendance_leave', 'approvals', 'validation_lab', 'defects', 'payroll', 'tqm', 'audit', 'reports'],
        'default_departments': [
            ('Operations', 'OPS', 'Core business operations'),
            ('Human Resources & Admin', 'HR', 'Workforce & workspace administration'),
            ('Finance & Compliance', 'FIN', 'Payroll, accounting & audit readiness'),
        ],
        'default_skills': [('Process Quality Management', 'Operations'), ('Workplace Compliance', 'Compliance')],
        'custom_fields': [],
        'default_shifts': [('Standard Office Shift', 'general', '09:00', '18:00', 'Sat,Sun')],
        'location_type': 'office',
        'dashboard_widgets': ['location_headcount', 'attendance_today', 'data_accuracy', 'pending_approvals'],
    },
}

DEFAULT_PAYROLL_POLICY = {
    'allowance_rules': [
        {'code': 'HRA', 'name': 'Housing Allowance', 'is_percentage': True, 'rate': 20.0},
        {'code': 'MED', 'name': 'Medical / Wellness Allowance', 'is_percentage': False, 'amount': 1500.0},
    ],
    'deduction_rules': [
        {'code': 'PF', 'name': 'Provident / Pension Contribution', 'is_percentage': True, 'rate': 12.0},
        {'code': 'TAX', 'name': 'Withholding Tax', 'is_percentage': True, 'rate': 5.0},
    ],
    'overtime_hourly_multiplier': 1.5,
    'effective_from': '2026-01-01',
    'auto_mark_paid_on_approve': False,
}

DEFAULT_LEAVE_TYPES = [
    ('Casual Leave', 'CL', Decimal('12.0'), True),
    ('Sick Leave', 'SL', Decimal('10.0'), True),
    ('Earned / Annual Leave', 'EL', Decimal('15.0'), True),
    ('Unpaid Leave', 'LWP', Decimal('30.0'), False),
]


class IndustryEngine:
    @classmethod
    def normalize_industry_key(cls, raw_industry: str) -> str:
        if not raw_industry:
            return 'it_software'
        val = raw_industry.strip().lower()
        if val in INDUSTRY_TEMPLATES:
            return val
        mapping = {
            'it': 'it_software', 'software': 'it_software', 'technology': 'it_software', 'it & software': 'it_software',
            'retail': 'retail', 'mall': 'retail', 'shopping mall': 'retail', 'shopping mall / retail': 'retail',
            'healthcare': 'healthcare', 'hospital': 'healthcare', 'healthcare / hospital': 'healthcare', 'medical': 'healthcare',
            'hotel': 'hospitality', 'hospitality': 'hospitality', 'hotel / hospitality': 'hospitality',
            'manufacturing': 'manufacturing', 'factory': 'manufacturing', 'manufacturing / factory': 'manufacturing',
            'education': 'education', 'school': 'education', 'college': 'education', 'education / school / college': 'education',
            'banking': 'banking', 'finance': 'banking', 'banking / finance': 'banking',
            'logistics': 'logistics', 'warehouse': 'logistics', 'logistics / warehouse': 'logistics',
            'construction': 'construction',
        }
        for k, target in mapping.items():
            if k in val:
                return target
        return 'other'

    @classmethod
    def get_templates_catalog(cls):
        return [
            {
                'key': t['key'],
                'label': t['label'],
                'short_label': t['short_label'],
                'badge_color': t['badge_color'],
                'description': t['description'],
                'terminology': t['terminology'],
                'default_modules': t['default_modules'],
                'custom_fields': t['custom_fields'],
                'dashboard_widgets': t['dashboard_widgets'],
            }
            for t in INDUSTRY_TEMPLATES.values()
        ]

    @classmethod
    def get_or_create_config(cls, company) -> CompanyIndustryConfig:
        cfg = CompanyIndustryConfig.query.filter_by(company_id=company.id).first()
        if cfg:
            return cfg
        return cls.initialize_workspace(company, company.industry or 'it_software')

    @classmethod
    def initialize_workspace(cls, company, raw_industry: str = None) -> CompanyIndustryConfig:
        """
        Safely provisions an industry-specific workspace for an approved/new company.
        Idempotent & non-destructive: preserves existing departments, skills, or employees.
        """
        key = cls.normalize_industry_key(raw_industry or company.industry)
        tpl = INDUSTRY_TEMPLATES.get(key, INDUSTRY_TEMPLATES['other'])

        company.industry = key

        cfg = CompanyIndustryConfig.query.filter_by(company_id=company.id).first()
        if not cfg:
            cfg = CompanyIndustryConfig(
                company_id=company.id,
                industry_key=key,
                industry_label=tpl['label'],
                enabled_modules_json=list(tpl['default_modules']),
                terminology_json=dict(tpl['terminology']),
                custom_fields_json=list(tpl['custom_fields']),
                approval_rules_json={'employee_creation': True, 'salary_change': True, 'status_change': True},
                payroll_policy_json=dict(DEFAULT_PAYROLL_POLICY),
                report_config_json={'default_format': 'csv', 'sanitize_formulas': True},
            )
            db.session.add(cfg)

        # Ensure persistent CompanySettingsRecord
        if not CompanySettingsRecord.query.filter_by(company_id=company.id).first():
            db.session.add(CompanySettingsRecord(
                company_id=company.id,
                validation_rules_json={
                    'require_phone': True, 'require_designation': True,
                    'min_phone_digits': 7, 'max_phone_digits': 15,
                    'prevent_future_dates': True, 'enforce_positive_salary': True,
                },
                tqm_settings_json={'pdca_cycle_frequency': 'Monthly', 'auto_scan_on_change': True, 'pareto_threshold_pct': 80.0},
                quality_targets_json={'record_validity_rate': 99.5, 'check_pass_rate': 99.0, 'completeness': 99.8, 'uniqueness': 100.0},
            ))

        # Seed industry departments if company has none
        if Department.query.filter_by(company_id=company.id).count() == 0:
            for dname, dcode, ddesc in tpl['default_departments']:
                db.session.add(Department(company_id=company.id, name=dname, code=dcode, description=ddesc))

        # Seed default primary operational location if none
        if CompanyLocation.query.filter_by(company_id=company.id).count() == 0:
            db.session.add(CompanyLocation(
                company_id=company.id,
                name=f"{company.name} HQ {tpl['terminology']['unit_singular'].split('/')[0].strip()}",
                code='HQ-01',
                location_type=tpl['location_type'],
                city=company.city,
                state=company.state,
                address=company.address,
                capacity=250,
            ))

        # Seed industry skills if company has none
        if Skill.query.filter_by(company_id=company.id).count() == 0:
            for sname, scat in tpl['default_skills']:
                db.session.add(Skill(company_id=company.id, name=sname, category=scat, industry_key=key))

        # Seed default shifts if company has none
        if Shift.query.filter_by(company_id=company.id).count() == 0:
            for sh_name, sh_type, st, et, offs in tpl['default_shifts']:
                db.session.add(Shift(company_id=company.id, name=sh_name, shift_type=sh_type, start_time=st, end_time=et, weekly_offs=offs))

        # Seed default leave types if company has none
        if LeaveType.query.filter_by(company_id=company.id).count() == 0:
            for l_name, l_code, l_quota, l_paid in DEFAULT_LEAVE_TYPES:
                db.session.add(LeaveType(company_id=company.id, name=l_name, code=l_code, annual_quota=l_quota, is_paid=l_paid))

        db.session.commit()
        RBACService.seed_company_custom_roles(company.id)
        return cfg

    @classmethod
    def switch_industry_safely(cls, company, new_industry_raw: str) -> CompanyIndustryConfig:
        """
        Migrates a company workspace to a new industry template WITHOUT deleting
        existing employees, departments, payroll, or audit history.
        """
        new_key = cls.normalize_industry_key(new_industry_raw)
        tpl = INDUSTRY_TEMPLATES.get(new_key, INDUSTRY_TEMPLATES['other'])
        cfg = cls.get_or_create_config(company)

        company.industry = new_key
        cfg.industry_key = new_key
        cfg.industry_label = tpl['label']

        # Preserve already enabled modules + add new template modules
        merged_modules = list(dict.fromkeys((cfg.enabled_modules_json or []) + tpl['default_modules']))
        cfg.enabled_modules_json = merged_modules
        cfg.terminology_json = dict(tpl['terminology'])

        # Merge custom field definitions without removing existing keys
        existing_keys = {f.get('key') for f in (cfg.custom_fields_json or []) if isinstance(f, dict)}
        merged_fields = list(cfg.custom_fields_json or [])
        for cf in tpl['custom_fields']:
            if cf['key'] not in existing_keys:
                merged_fields.append(cf)
        cfg.custom_fields_json = merged_fields

        # Seed missing skills safely without deleting existing skills
        existing_skill_names = {s.name.lower() for s in Skill.query.filter_by(company_id=company.id).all()}
        for sname, scat in tpl['default_skills']:
            if sname.lower() not in existing_skill_names:
                db.session.add(Skill(company_id=company.id, name=sname, category=scat, industry_key=new_key))

        db.session.commit()
        return cfg

    @classmethod
    def seed_industries_catalog(cls):
        """Seeds PostgreSQL `industries` and `industry_designations` tables idempotently."""
        from app.models.registration import Industry, IndustryDesignation
        for idx, (key, tpl) in enumerate(INDUSTRY_TEMPLATES.items(), start=1):
            ind = Industry.query.filter_by(key=key).first()
            if not ind:
                ind = Industry(
                    key=key,
                    label=tpl['label'],
                    short_label=tpl['short_label'],
                    description=tpl['description'],
                    badge_color=tpl['badge_color'],
                    is_active=True,
                    sort_order=idx
                )
                db.session.add(ind)
                db.session.flush()
            else:
                ind.label = tpl['label']
                ind.short_label = tpl['short_label']
                ind.description = tpl['description']
                ind.badge_color = tpl['badge_color']
                ind.sort_order = idx

            role_examples = (tpl.get('terminology') or {}).get('role_examples') or []
            for d_idx, title in enumerate(role_examples, start=1):
                existing = IndustryDesignation.query.filter_by(industry_key=key, title=title).first()
                if not existing:
                    db.session.add(IndustryDesignation(
                        industry_key=key,
                        title=title,
                        suggested_system_role='EMPLOYEE',
                        is_active=True,
                        sort_order=d_idx
                    ))
        db.session.commit()

    @classmethod
    def get_registration_catalog(cls):
        """Returns database-backed industry & designation catalog for universal registration."""
        from app.models.registration import Industry, IndustryDesignation
        if Industry.query.count() == 0:
            cls.seed_industries_catalog()
        industries = Industry.query.filter_by(is_active=True).order_by(Industry.sort_order.asc()).all()
        designations_by_ind = {}
        for d in IndustryDesignation.query.filter_by(is_active=True).order_by(IndustryDesignation.sort_order.asc()).all():
            designations_by_ind.setdefault(d.industry_key, []).append(d.to_dict())

        result = []
        for ind in industries:
            d = ind.to_dict()
            d['suggested_designations'] = designations_by_ind.get(ind.key, [])
            result.append(d)
        return result

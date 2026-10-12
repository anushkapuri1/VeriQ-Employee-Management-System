"""
VeriQ - Database Initialization & Seed Script
Populates the SQLite database with departments, default administrator,
quality targets, and 15 realistic fictional employees across departments.
"""
import os
import sys
from datetime import date

# Ensure backend root is on Python search path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app, db
from app.models.user import User
from app.models.department import Department
from app.models.employee import Employee
from app.models.data_quality import QualityTarget
from app.services.audit_service import log_event
from app.services.quality_service import run_quality_scan

app = create_app('development')

DEMO_DEPARTMENTS = [
    {'name': 'Engineering', 'code': 'ENG'},
    {'name': 'Quality Assurance', 'code': 'QA'},
    {'name': 'Human Resources', 'code': 'HR'},
    {'name': 'Finance & Accounting', 'code': 'FIN'},
    {'name': 'Marketing & Growth', 'code': 'MKT'},
    {'name': 'Product Management', 'code': 'PRD'},
    {'name': 'Customer Operations', 'code': 'OPS'},
]

DEMO_EMPLOYEES = [
    {
        'full_name': 'Dr. Marcus Vance',
        'email': 'marcus.vance@veriq.demo',
        'phone': '+1 (555) 234-5678',
        'dept': 'Engineering',
        'designation': 'Principal Systems Architect',
        'joining_date': '2021-02-15',
        'salary': 145000,
        'status': 'Active'
    },
    {
        'full_name': 'Elena Rostova',
        'email': 'elena.rostova@veriq.demo',
        'phone': '+1 (555) 345-6789',
        'dept': 'Quality Assurance',
        'designation': 'Lead TQM Auditor',
        'joining_date': '2020-08-10',
        'salary': 118000,
        'status': 'Active'
    },
    {
        'full_name': 'Kavita Subramanian',
        'email': 'kavita.s@veriq.demo',
        'phone': '+1 (555) 456-7890',
        'dept': 'Engineering',
        'designation': 'Senior Data Engineer',
        'joining_date': '2022-04-01',
        'salary': 128000,
        'status': 'Active'
    },
    {
        'full_name': 'David O\'Connor',
        'email': 'david.oconnor@veriq.demo',
        'phone': '+1 (555) 567-8901',
        'dept': 'Finance & Accounting',
        'designation': 'Financial Controller',
        'joining_date': '2019-11-20',
        'salary': 110000,
        'status': 'Active'
    },
    {
        'full_name': 'Amara Okonjo',
        'email': 'amara.okonjo@veriq.demo',
        'phone': '+1 (555) 678-9012',
        'dept': 'Human Resources',
        'designation': 'Director of People Operations',
        'joining_date': '2021-06-15',
        'salary': 115000,
        'status': 'Active'
    },
    {
        'full_name': 'Liam Chen',
        'email': 'liam.chen@veriq.demo',
        'phone': '+1 (555) 789-0123',
        'dept': 'Product Management',
        'designation': 'Senior Product Manager',
        'joining_date': '2022-01-10',
        'salary': 130000,
        'status': 'Active'
    },
    {
        'full_name': 'Sophia Al-Mansoor',
        'email': 'sophia.mansoor@veriq.demo',
        'phone': '+1 (555) 890-1234',
        'dept': 'Marketing & Growth',
        'designation': 'Content & Brand Strategist',
        'joining_date': '2023-03-22',
        'salary': 92000,
        'status': 'Active'
    },
    {
        'full_name': 'Mateo Hernandez',
        'email': 'mateo.h@veriq.demo',
        'phone': '+1 (555) 901-2345',
        'dept': 'Customer Operations',
        'designation': 'Support Operations Manager',
        'joining_date': '2022-09-05',
        'salary': 85000,
        'status': 'Active'
    },
    {
        'full_name': 'Sarah Jenkins',
        'email': 'sarah.jenkins@veriq.demo',
        'phone': '+1 (555) 012-3456',
        'dept': 'Quality Assurance',
        'designation': 'QA Automation Specialist',
        'joining_date': '2023-05-18',
        'salary': 96000,
        'status': 'Active'
    },
    {
        'full_name': 'Hiroshi Tanaka',
        'email': 'hiroshi.tanaka@veriq.demo',
        'phone': '+1 (555) 123-4560',
        'dept': 'Engineering',
        'designation': 'Full Stack Developer',
        'joining_date': '2023-08-01',
        'salary': 105000,
        'status': 'Active'
    },
    {
        'full_name': 'Chloe Dupont',
        'email': 'chloe.dupont@veriq.demo',
        'phone': '+1 (555) 234-5601',
        'dept': 'Human Resources',
        'designation': 'Talent Acquisition Partner',
        'joining_date': '2024-02-12',
        'salary': 78000,
        'status': 'Active'
    },
    {
        'full_name': 'Zainab Qureshi',
        'email': 'zainab.q@veriq.demo',
        'phone': '+1 (555) 345-6712',
        'dept': 'Finance & Accounting',
        'designation': 'Senior Financial Analyst',
        'joining_date': '2022-10-15',
        'salary': 88000,
        'status': 'On Leave'
    },
    {
        'full_name': 'Benjamin Hayes',
        'email': 'ben.hayes@veriq.demo',
        'phone': '+1 (555) 456-7823',
        'dept': 'Marketing & Growth',
        'designation': 'Performance Marketing Lead',
        'joining_date': '2021-12-01',
        'salary': 98000,
        'status': 'Active'
    },
    {
        'full_name': 'Ananya Sen',
        'email': 'ananya.sen@veriq.demo',
        'phone': '+1 (555) 567-8934',
        'dept': 'Customer Operations',
        'designation': 'Client Solutions Specialist',
        'joining_date': '2023-11-20',
        'salary': 72000,
        'status': 'Inactive'
    },
    {
        'full_name': 'Tobias Richter',
        'email': 'tobias.richter@veriq.demo',
        'phone': '+1 (555) 678-9045',
        'dept': 'Engineering',
        'designation': 'DevOps & Site Reliability Engineer',
        'joining_date': '2022-07-14',
        'salary': 122000,
        'status': 'Active'
    },
    {
        'full_name': 'Robert Kowalski',
        'email': 'robert.k@veriq.demo',
        'phone': '456-78',
        'dept': 'Customer Operations',
        'designation': 'Tier 1 Support Agent',
        'joining_date': '2023-04-12',
        'salary': 54000,
        'status': 'Active'
    },
    {
        'full_name': 'Clara Oswald',
        'email': 'clara.oswald@invalid-domain',
        'phone': '+1 (555) 789-4321',
        'dept': 'Marketing & Growth',
        'designation': 'Campaign Associate',
        'joining_date': '2023-09-01',
        'salary': 62000,
        'status': 'Active'
    },
    {
        'full_name': 'Samuel Green',
        'email': 'samuel.green@veriq.demo',
        'phone': '+1 (555) 890-5432',
        'dept': 'Finance & Accounting',
        'designation': 'Junior Auditor',
        'joining_date': '2024-01-15',
        'salary': 0,
        'status': 'Active'
    },
    {
        'full_name': 'Pooja Patel',
        'email': 'pooja.patel@veriq.demo',
        'phone': '+1 (555) 901-6543',
        'dept': 'Product Management',
        'designation': 'Associate Product Manager',
        'joining_date': '2028-11-01',
        'salary': 76000,
        'status': 'Active'
    },
    {
        'full_name': 'Devon Vance',
        'email': 'devon.vance@veriq.demo',
        'phone': '+1 (555) 012-7654',
        'dept': 'Engineering',
        'designation': '',
        'joining_date': '2024-03-01',
        'salary': 92000,
        'status': 'Active'
    }
]

QUALITY_TARGET_CONFIGS = [
    ('Overall Quality Score', 90.0),
    ('Completeness', 95.0),
    ('Validity', 92.0),
    ('Uniqueness', 99.0),
    ('Consistency', 95.0),
]

def seed_database(reset: bool = False):
    with app.app_context():
        if reset:
            print("Resetting database tables...")
            db.drop_all()

        db.create_all()

        # 1. Administrator User
        admin = User.query.filter_by(email='admin@veriq.demo').first()
        if not admin:
            admin = User(
                email='admin@veriq.demo',
                full_name='Chief Quality Officer (Admin)',
                role='admin',
                is_active=True
            )
            admin.set_password('Admin@123')
            db.session.add(admin)
            db.session.flush()
            print("[+] Created default administrator: admin@veriq.demo / Admin@123")
        else:
            print("[-] Administrator account exists: admin@veriq.demo")

        # 2. Departments
        dept_map = {}
        for d_spec in DEMO_DEPARTMENTS:
            dept = Department.query.filter_by(name=d_spec['name']).first()
            if not dept:
                dept = Department(name=d_spec['name'], code=d_spec['code'], is_active=True)
                db.session.add(dept)
                db.session.flush()
                print(f"[+] Added department: {dept.name} ({dept.code})")
            dept_map[d_spec['name']] = dept

        # 3. Quality Targets
        for metric_name, target_val in QUALITY_TARGET_CONFIGS:
            target = QualityTarget.query.filter_by(metric_name=metric_name).first()
            if not target:
                target = QualityTarget(metric_name=metric_name, target_value=target_val)
                db.session.add(target)
                print(f"[+] Configured Quality Target: {metric_name} = {target_val}%")

        # 4. Employees
        for emp_spec in DEMO_EMPLOYEES:
            existing = Employee.query.filter_by(email=emp_spec['email']).first()
            if not existing:
                dept_obj = dept_map.get(emp_spec['dept'])
                # Generate unique employee_id
                last_emp = Employee.query.order_by(Employee.id.desc()).first()
                next_num = (last_emp.id + 1) if last_emp else 1
                emp_code = f'VRQ-{next_num:05d}'
                while Employee.query.filter_by(employee_id=emp_code).first():
                    next_num += 1
                    emp_code = f'VRQ-{next_num:05d}'

                emp = Employee(
                    employee_id=emp_code,
                    full_name=emp_spec['full_name'],
                    email=emp_spec['email'],
                    phone=emp_spec['phone'],
                    department_id=dept_obj.id,
                    designation=emp_spec['designation'],
                    joining_date=date.fromisoformat(emp_spec['joining_date']),
                    salary=emp_spec['salary'],
                    status=emp_spec['status']
                )
                db.session.add(emp)
                db.session.flush()

                # Audit Log event
                log_event(
                    user_email='system@veriq.demo',
                    action='CREATE',
                    entity_type='Employee',
                    entity_id=emp.employee_id,
                    description=f"Initialized employee record for {emp.full_name} ({emp.employee_id})",
                    new_values=emp.to_dict()
                )
                print(f"[+] Seeded employee: {emp.employee_id} - {emp.full_name}")

        db.session.commit()

        # 5. Run Quality Scan
        print("Running initial TQM data quality audit scan...")
        run_quality_scan()

        print("\n" + "=" * 50)
        print("VeriQ Database Initialization Complete!")
        print("=" * 50)
        print("Demo Credentials:")
        print("  Email:    admin@veriq.demo")
        print("  Password: Admin@123")
        print("=" * 50)

if __name__ == '__main__':
    reset_flag = '--reset' in sys.argv
    seed_database(reset=reset_flag)

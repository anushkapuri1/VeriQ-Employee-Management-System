"""
Idempotent initial seed for multi-industry VeriQ showcase workspaces.
Seeds ONLY if companies table is empty; never overwrites or duplicates existing tenants.
"""
import os
import sys
from datetime import date, datetime, timezone
from decimal import Decimal

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app import create_app, db
from app.models.company import Company, CompanyMembership
from app.models.user import User
from app.models.department import Department
from app.models.employee import Employee
from app.models.industry import CompanyLocation
from app.models.workforce_ops import Skill, EmployeeSkill, ProjectTeam, WorkAssignment, AttendanceRecord
from app.models.enums import CompanyStatus, UserRole, EmploymentStatus
from app.services.industry_engine import IndustryEngine


def seed_showcase():
    app = create_app('development')
    with app.app_context():
        if Company.query.count() > 0:
            print("Companies already exist in database; skipping initial showcase seed.")
            return

        now = datetime.now(timezone.utc)

        # 1. ABC Technologies (IT & Software)
        it_comp = Company(
            name='ABC Technologies',
            legal_name='ABC Technologies Pvt. Ltd.',
            industry='it_software',
            company_size='101-500',
            country='India',
            state='Karnataka',
            city='Bengaluru',
            address='Outer Ring Road, Bellandur, Bengaluru',
            official_email='contact@abctech.io',
            contact_number='+919876543210',
            owner_name='ABC Founder',
            owner_email='owner@abctech.io',
            description='Enterprise Cloud, AI/ML & Full-Stack Software Solutions.',
            status=CompanyStatus.ACTIVE.value,
            email_verified_at=now,
            reviewed_at=now,
            review_notes='Verified IT organization approved on platform launch.'
        )
        db.session.add(it_comp)
        db.session.flush()

        demo_pw = os.environ.get('SEED_DEMO_PASSWORD', 'ChangeMeOnFirstLogin#2026')
        admin_u = User.query.filter_by(email='admin@abctech.io').first()
        if not admin_u:
            admin_u = User(
                email='admin@abctech.io',
                full_name='ABC IT Admin',
                phone='+919811234567',
                phone_country='IN',
                role=UserRole.COMPANY_ADMIN.value,
                is_email_verified=True,
                is_phone_verified=True,
                is_active=True
            )
            admin_u.set_password(demo_pw)
            db.session.add(admin_u)
            db.session.flush()

        db.session.add(CompanyMembership(user_id=admin_u.id, company_id=it_comp.id, role=UserRole.COMPANY_ADMIN.value, is_active=True))
        IndustryEngine.initialize_workspace(it_comp, 'it_software')

        eng_dept = Department.query.filter_by(company_id=it_comp.id, code='ENG').first()
        hq_loc = CompanyLocation.query.filter_by(company_id=it_comp.id).first()

        emp1 = Employee(
            company_id=it_comp.id, department_id=eng_dept.id if eng_dept else None, location_id=hq_loc.id if hq_loc else None,
            employee_id_number='ABC-001', first_name='Aarav', last_name='Sharma', email='aarav.sharma@abctech.io',
            phone='+919820112233', phone_country='IN', designation='Principal Software Architect',
            joining_date=date(2024, 3, 15), base_salary=Decimal('1850000.00'), currency='INR',
            employment_status=EmploymentStatus.ACTIVE.value, is_approved=True,
            custom_fields_json={'primary_tech_stack': 'Python / PostgreSQL / React', 'engineering_grade': 'L5'}
        )
        emp2 = Employee(
            company_id=it_comp.id, department_id=eng_dept.id if eng_dept else None, location_id=hq_loc.id if hq_loc else None,
            employee_id_number='ABC-002', first_name='Priya', last_name='Nair', email='priya.nair@abctech.io',
            phone='+919845001122', phone_country='IN', designation='QA Automation Lead',
            joining_date=date(2024, 7, 1), base_salary=Decimal('1150000.00'), currency='INR',
            employment_status=EmploymentStatus.ACTIVE.value, is_approved=True,
            custom_fields_json={'primary_tech_stack': 'Python / Pytest / DevOps', 'engineering_grade': 'L4'}
        )
        db.session.add_all([emp1, emp2])
        db.session.flush()

        py_skill = Skill.query.filter_by(company_id=it_comp.id, name='Python').first()
        re_skill = Skill.query.filter_by(company_id=it_comp.id, name='React').first()
        if py_skill:
            db.session.add(EmployeeSkill(company_id=it_comp.id, employee_id=emp1.id, skill_id=py_skill.id, proficiency_level=5, years_experience=Decimal('6.5'), is_verified=True))
        if re_skill:
            db.session.add(EmployeeSkill(company_id=it_comp.id, employee_id=emp2.id, skill_id=re_skill.id, proficiency_level=4, years_experience=Decimal('3.5'), is_verified=True))

        team = ProjectTeam(company_id=it_comp.id, department_id=eng_dept.id if eng_dept else None, name='VeriQ Core Cloud Squad', code='CLOUD-1', team_leader_id=emp1.id, description='Multi-tenant SaaS & API Governance')
        db.session.add(team)
        db.session.flush()
        db.session.add(WorkAssignment(company_id=it_comp.id, team_id=team.id, employee_id=emp1.id, title='Finalize Industry Workspace Config API', priority='high', status='in_progress', estimated_hours=Decimal('12.0')))
        db.session.add(AttendanceRecord(company_id=it_comp.id, employee_id=emp1.id, location_id=hq_loc.id if hq_loc else None, work_date=date.today(), status='present'))

        # 2. City Mall (Retail) & 3. City Care Hospital (Healthcare)
        for cname, ind, city, adm_email, adm_name, st_val in [
            ('City Mall', 'retail', 'New Delhi', 'admin@citymall.io', 'Vikram Kapoor', CompanyStatus.ACTIVE.value),
            ('City Care Hospital', 'healthcare', 'Mumbai', 'admin@citycare.org', 'Dr. Meera Iyer', CompanyStatus.ACTIVE.value),
        ]:
            c = Company(name=cname, legal_name=f"{cname} Group", industry=ind, country='India', city=city, status=st_val, reviewed_at=now, email_verified_at=now)
            db.session.add(c)
            db.session.flush()
            u = User(email=adm_email, full_name=adm_name, role=UserRole.COMPANY_ADMIN.value, is_email_verified=True, is_active=True)
            u.set_password('Welcome@123')
            db.session.add(u)
            db.session.flush()
            db.session.add(CompanyMembership(user_id=u.id, company_id=c.id, role=UserRole.COMPANY_ADMIN.value, is_active=True))
            IndustryEngine.initialize_workspace(c, ind)

        db.session.commit()
        print("Multi-industry showcase workspaces seeded successfully.")


if __name__ == '__main__':
    seed_showcase()

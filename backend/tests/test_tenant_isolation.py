from datetime import date
from decimal import Decimal
from app.models.base import db
from app.models.enums import UserRole, CompanyStatus, EmploymentStatus
from app.models.company import Company, CompanyMembership
from app.models.user import User
from app.models.employee import Employee
from app.models.payroll import PayrollPeriod, PayrollEntry, Payslip
from app.models.audit import AuditEvent

def create_second_tenant():
    """Helper to create Company B with an admin and an employee."""
    comp_b = Company(name="Beta Corp", status=CompanyStatus.VERIFIED.value, country="US")
    db.session.add(comp_b)
    db.session.flush()

    admin_b = User(email="admin@beta.com", full_name="Beta Admin", role=UserRole.COMPANY_ADMIN.value, is_email_verified=True)
    admin_b.set_password("BetaPass123!")
    db.session.add(admin_b)
    db.session.flush()

    mem_b = CompanyMembership(user_id=admin_b.id, company_id=comp_b.id, role=UserRole.COMPANY_ADMIN.value)
    db.session.add(mem_b)

    emp_b = Employee(
        company_id=comp_b.id,
        employee_id_number="EMP-B01",
        first_name="Bob",
        last_name="Beta",
        email="bob@beta.com",
        employment_status=EmploymentStatus.ACTIVE.value,
        joining_date=date(2024, 1, 1),
        base_salary=Decimal('5000.00')
    )
    db.session.add(emp_b)

    # Audit event for Company B
    audit_b = AuditEvent(company_id=comp_b.id, action="BETA_ACTION", outcome="SUCCESS")
    db.session.add(audit_b)

    db.session.commit()
    return comp_b, admin_b, emp_b

def test_tenant_employee_isolation(client, company_admin):
    """Company A admin cannot read or list Company B employees."""
    comp_b, _, emp_b = create_second_tenant()

    # Log in as Company A Admin
    client.post('/api/auth/login', json={'email': 'admin@acme.com', 'password': 'AdminPass123!'})

    # List employees
    res = client.get('/api/employees')
    assert res.status_code == 200
    ids = [e['id'] for e in res.get_json()['employees']]
    assert emp_b.id not in ids

    # Direct access to Company B's employee
    res_direct = client.get(f'/api/employees/{emp_b.id}')
    assert res_direct.status_code == 404

def test_tenant_audit_isolation(client, company_admin):
    """Company A cannot view Company B's audit events."""
    comp_b, _, _ = create_second_tenant()

    # Log in as Company A Admin
    client.post('/api/auth/login', json={'email': 'admin@acme.com', 'password': 'AdminPass123!'})

    res = client.get('/api/audit')
    assert res.status_code == 200
    events = res.get_json()['events']
    actions = [e['action'] for e in events]
    assert "BETA_ACTION" not in actions

def test_employee_payslip_isolation(client, company_admin, employee_user):
    """An employee cannot access another employee's payslip."""
    emp_user, company = employee_user
    
    # Create two employees
    emp1 = Employee(
        company_id=company.id,
        user_id=emp_user.id,
        employee_id_number="EMP-001",
        first_name="Charlie",
        last_name="Employee",
        email=emp_user.email,
        joining_date=date(2024, 1, 1),
        base_salary=Decimal('4000.00')
    )
    emp2 = Employee(
        company_id=company.id,
        employee_id_number="EMP-002",
        first_name="David",
        last_name="Other",
        email="david@acme.com",
        joining_date=date(2024, 1, 1),
        base_salary=Decimal('6000.00')
    )
    db.session.add_all([emp1, emp2])
    db.session.flush()

    period = PayrollPeriod(
        company_id=company.id,
        period_name="Oct 2026",
        start_date=date(2026, 10, 1),
        end_date=date(2026, 10, 31)
    )
    db.session.add(period)
    db.session.flush()

    entry2 = PayrollEntry(
        payroll_period_id=period.id,
        employee_id=emp2.id,
        company_id=company.id,
        base_pay=Decimal('6000.00'),
        gross_salary=Decimal('6000.00'),
        net_salary=Decimal('5000.00')
    )
    db.session.add(entry2)
    db.session.flush()

    slip2 = Payslip(
        payroll_entry_id=entry2.id,
        employee_id=emp2.id,
        company_id=company.id,
        payslip_number="PAY-DAVID-001",
        issue_date=date(2026, 10, 31),
        gross_amount=Decimal('6000.00'),
        net_amount=Decimal('5000.00')
    )
    db.session.add(slip2)
    db.session.commit()

    # Login as Charlie (emp1)
    client.post('/api/auth/login', json={'email': emp_user.email, 'password': 'EmpPass123!'})

    # Charlie should not see David's payslip
    res = client.get('/api/payroll/payslips')
    assert res.status_code == 200
    slip_ids = [s['id'] for s in res.get_json()['payslips']]
    assert slip2.id not in slip_ids

    # Direct access denied
    res_direct = client.get(f'/api/payroll/payslips/{slip2.id}')
    assert res_direct.status_code == 403

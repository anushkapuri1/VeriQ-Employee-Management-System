import io
import uuid
from datetime import date
from decimal import Decimal
from app.models.base import db
from app.models.company import Company, CompanyMembership
from app.models.user import User
from app.models.employee import Employee
from app.models.payroll import PayrollPeriod, Payslip, PayrollEntry
from app.models.audit import AuditEvent
from app.models.enums import UserRole, CompanyStatus


def _uid(prefix):
    return f"{prefix}_{uuid.uuid4().hex[:6]}"


def _register_and_activate_company(client):
    admin_email = f"{_uid('adm')}@fintechco.io"
    comp_name = _uid('FinTech Secure')
    res = client.post('/api/auth/register-company', json={
        'company_name': comp_name,
        'industry': 'it_software',
        'full_name': 'Admin Root',
        'email': admin_email,
        'password': 'AdminPass#2026',
    })
    assert res.status_code == 201
    comp_id = res.get_json()['company']['id']
    admin_id = res.get_json()['user']['id']
    comp = db.session.get(Company, comp_id)
    comp.status = CompanyStatus.ACTIVE.value
    db.session.commit()
    return comp, admin_email, admin_id


def _create_company_member(company_id, role, prefix):
    email = f"{_uid(prefix)}@fintechco.io"
    u = User(email=email, full_name=f"{prefix.title()} User", role=role, is_active=True, is_email_verified=True)
    u.set_password('MemberPass#2026')
    db.session.add(u)
    db.session.flush()
    db.session.add(CompanyMembership(user_id=u.id, company_id=company_id, role=role, is_active=True))
    db.session.commit()
    return u, email


def test_strict_financial_privacy_rbac_bank_encryption_and_isolation(client):
    """
    Phase 22 Critical Security Tests:
    - HR cannot access salary APIs, bank detail APIs, payroll periods, payslips, or exports.
    - Company Admin cannot read financial/salary/bank/payroll APIs by default unless explicitly granted.
    - Super Admin cannot access private company financial endpoints.
    - Accountant CAN access salary, Fernet-encrypted bank details (masked + reveal audit), payroll & exports.
    - Employee A cannot access Employee B's salary, bank details, profile, or payslip.
    """
    comp, admin_email, admin_id = _register_and_activate_company(client)
    hr_user, hr_email = _create_company_member(comp.id, UserRole.HR_MANAGER.value, 'hr')
    acct_user, acct_email = _create_company_member(comp.id, UserRole.ACCOUNTANT.value, 'acct')
    emp_a_user, emp_a_email = _create_company_member(comp.id, UserRole.EMPLOYEE.value, 'empa')
    emp_b_user, emp_b_email = _create_company_member(comp.id, UserRole.EMPLOYEE.value, 'empb')

    sa_email = f"{_uid('sa')}@veriq.platform"
    sa = User(email=sa_email, full_name='Super Admin', role=UserRole.SUPER_ADMIN.value, is_active=True, is_email_verified=True)
    sa.set_password('SuperPass#2026')
    db.session.add(sa)

    emp_a = Employee(
        company_id=comp.id, user_id=emp_a_user.id,
        employee_id_number='FIN-001', first_name='Alice', last_name='Dev',
        email=emp_a_email, joining_date=date(2025, 1, 1), base_salary=Decimal('120000.00'), currency='INR'
    )
    emp_b = Employee(
        company_id=comp.id, user_id=emp_b_user.id,
        employee_id_number='FIN-002', first_name='Bob', last_name='QA',
        email=emp_b_email, joining_date=date(2025, 1, 1), base_salary=Decimal('95000.00'), currency='INR'
    )
    db.session.add_all([emp_a, emp_b])
    db.session.commit()
    client.post('/api/auth/logout')

    # 1. SUPER ADMIN: Blocked from private tenant financial endpoints (403 TENANT_PRIVACY_SHIELD)
    client.post('/api/auth/login', json={'email': sa_email, 'password': 'SuperPass#2026'})
    assert client.get('/api/payroll/periods').status_code == 403
    assert client.get('/api/payroll/payslips').status_code == 403
    assert client.get(f'/api/employees/{emp_a.id}/salary').status_code == 403
    assert client.get(f'/api/employees/{emp_a.id}/bank-details').status_code == 403
    client.post('/api/auth/logout')

    # 2. HR MANAGER: Zero financial/salary/bank/payroll access
    client.post('/api/auth/login', json={'email': hr_email, 'password': 'MemberPass#2026'})
    res_hr_list = client.get('/api/employees')
    assert res_hr_list.status_code == 200
    emp_rows = res_hr_list.get_json()['employees']
    assert all(e['salary_restricted'] is True and e['base_salary'] is None for e in emp_rows)

    assert client.get(f'/api/employees/{emp_a.id}/salary').status_code == 403
    assert client.get(f'/api/employees/{emp_a.id}/bank-details').status_code == 403
    assert client.put(f'/api/employees/{emp_a.id}/bank-details', json={'bank_name': 'HDFC', 'account_number': '1234567890', 'routing_or_ifsc': 'HDFC0001'}).status_code == 403
    assert client.get('/api/payroll/periods').status_code == 403
    assert client.get('/api/payroll/payslips').status_code == 403
    assert client.get('/api/payroll/export/csv').status_code == 403
    assert client.get('/api/reports/summary').get_json()['payroll']['restricted'] is True
    client.post('/api/auth/logout')

    # 3. COMPANY ADMIN: Deny-by-default financial access unless explicitly granted
    client.post('/api/auth/login', json={'email': admin_email, 'password': 'AdminPass#2026'})
    assert client.get(f'/api/employees/{emp_a.id}/salary').status_code == 403
    assert client.get(f'/api/employees/{emp_a.id}/bank-details').status_code == 403
    assert client.get('/api/payroll/periods').status_code == 403
    assert client.get('/api/payroll/payslips').status_code == 403
    client.post('/api/auth/logout')

    # 4. ACCOUNTANT: Full authorized salary, Fernet-encrypted banking, payroll & payslip access
    client.post('/api/auth/login', json={'email': acct_email, 'password': 'MemberPass#2026'})
    res_sal = client.get(f'/api/employees/{emp_a.id}/salary')
    assert res_sal.status_code == 200
    assert res_sal.get_json()['base_salary'] == 120000.0

    # Store encrypted bank details
    res_bank_put = client.put(f'/api/employees/{emp_a.id}/bank-details', json={
        'account_holder_name': 'Alice Dev',
        'bank_name': 'ICICI Bank',
        'account_number': '998877665544',
        'routing_or_ifsc': 'ICIC0001234',
        'account_type': 'savings',
        'currency': 'INR',
    })
    assert res_bank_put.status_code == 200
    assert res_bank_put.get_json()['bank_details']['account_number_masked'] == 'XXXXXX5544'

    # Masked by default on GET, decrypted ONLY on ?reveal=true (and logged)
    res_bank_masked = client.get(f'/api/employees/{emp_a.id}/bank-details')
    assert 'account_number' not in res_bank_masked.get_json()['bank_details']
    res_bank_rev = client.get(f'/api/employees/{emp_a.id}/bank-details?reveal=true')
    assert res_bank_rev.get_json()['bank_details']['account_number'] == '998877665544'
    assert res_bank_rev.get_json()['bank_details']['routing_or_ifsc'] == 'ICIC0001234'

    # Accountant creates period -> calculates -> approves -> finalizes -> confirms payment -> exports CSV
    res_p = client.post('/api/payroll/periods', json={'period_name': 'Nov 2026 Fin', 'start_date': '2026-11-01', 'end_date': '2026-11-30'})
    assert res_p.status_code == 201
    period_id = res_p.get_json()['period']['id']
    assert client.post(f'/api/payroll/periods/{period_id}/calculate').status_code == 200
    assert client.post(f'/api/payroll/periods/{period_id}/transition', json={'target_status': 'approved'}).status_code == 200
    assert client.post(f'/api/payroll/periods/{period_id}/transition', json={'target_status': 'processed'}).status_code == 200
    assert client.post(f'/api/payroll/periods/{period_id}/transition', json={'target_status': 'finalized'}).status_code == 200

    res_slips = client.get('/api/payroll/payslips')
    assert res_slips.status_code == 200
    slips = res_slips.get_json()['payslips']
    assert len(slips) == 2

    slip_b = next(s for s in slips if s['employee_id'] == emp_b.id)
    assert client.get(f'/api/payroll/export/csv?period_id={period_id}').status_code == 200
    client.post('/api/auth/logout')

    # 5. EMPLOYEE A: Can access strictly OWN salary, bank & payslip; blocked from Employee B
    client.post('/api/auth/login', json={'email': emp_a_email, 'password': 'MemberPass#2026'})
    assert client.get(f'/api/employees/{emp_a.id}/salary').status_code == 200
    assert client.get(f'/api/employees/{emp_a.id}/bank-details').status_code == 200
    assert client.get('/api/payroll/my-salary').status_code == 200
    assert client.get(f'/api/employees/{emp_b.id}').status_code == 403
    assert client.get(f'/api/employees/{emp_b.id}/salary').status_code == 403
    assert client.get(f'/api/employees/{emp_b.id}/bank-details').status_code == 403
    assert client.get(f"/api/payroll/payslips/{slip_b['id']}").status_code == 403
    client.post('/api/auth/logout')

    # Verify audit events never stored raw full account number
    bank_audits = AuditEvent.query.filter_by(company_id=comp.id, action='BANK_DETAILS_UPDATED').all()
    assert len(bank_audits) >= 1
    assert '998877665544' not in str(bank_audits[0].details_json)


def test_suspended_company_blocked_and_bulk_csv_import(client):
    """Tests bulk CSV import with duplicate detection AND suspended company access lock."""
    comp, admin_email, admin_id = _register_and_activate_company(client)

    csv_content = (
        "employee_id,full_name,email,designation,joining_date,currency\n"
        "BLK-101,Meera Nair,meera.nair@fintechco.io,QA Analyst,2026-01-15,INR\n"
        "BLK-101,Dup Code,dup@fintechco.io,QA Analyst,2026-01-15,INR\n"
        "BLK-102,MissingEmail,,Engineer,2026-01-15,INR\n"
    )
    res_imp = client.post('/api/employees/import', data={
        'file': (io.BytesIO(csv_content.encode('utf-8')), 'batch.csv')
    }, content_type='multipart/form-data')
    assert res_imp.status_code == 201
    imp_data = res_imp.get_json()
    assert imp_data['created_count'] == 1
    assert imp_data['skipped_count'] == 2

    # Suspend company and verify protected endpoints return 403 COMPANY_SUSPENDED
    comp.status = CompanyStatus.SUSPENDED.value
    db.session.commit()

    res_blocked = client.get('/api/employees')
    assert res_blocked.status_code == 403
    assert res_blocked.get_json()['code'] == 'COMPANY_SUSPENDED'

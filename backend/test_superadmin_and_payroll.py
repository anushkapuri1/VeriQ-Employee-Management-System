import sys
import os
from decimal import Decimal

if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app import create_app, db
from app.models.user import User
from app.models.company import Company, CompanyMembership
from app.models.employee import Employee
from app.models.payroll import PayrollPeriod, PayrollEntry, Payslip, PaymentStatusRecord
from app.models.enums import UserRole, CompanyStatus, PayrollStatus, PaymentStatus

def run_tests():
    app = create_app('development')
    client = app.test_client()

    print("\n=======================================================")
    print("🚀 1. TESTING SUPER ADMIN PLATFORM CONTROLLER & PRIVACY")
    print("=======================================================")

    # 1.1 Login as Super Admin
    resp = client.post('/api/auth/login', json={
        'email': 'superadmin@veriq.io',
        'password': 'SuperAdmin@123'
    })
    assert resp.status_code == 200, f"Super admin login failed: {resp.get_json()}"
    user_data = resp.get_json()['user']
    print(f"✅ Super Admin logged in: {user_data['email']}, Role: {user_data['role']}")
    assert user_data['role'] == 'SUPER_ADMIN'

    # 1.2 Fetch platform stats
    resp = client.get('/api/super-admin/stats')
    assert resp.status_code == 200, f"Stats failed: {resp.get_json()}"
    stats = resp.get_json()
    print(f"✅ Platform Stats fetched: {stats['companies']['total']} companies, {stats['workforce']['total_employees']} employees")

    # 1.3 Fetch companies list
    resp = client.get('/api/super-admin/companies')
    assert resp.status_code == 200, f"List companies failed: {resp.get_json()}"
    companies = resp.get_json()['companies']
    print(f"✅ Companies fetched: {len(companies)} registered workspaces")
    assert len(companies) > 0

    first_company = companies[0]
    cid = first_company['id']

    # Check zero confidential details leak
    for c in companies:
        assert 'salary' not in c, "LEAK: salary exposed in superadmin companies!"
        assert 'bank_account' not in c, "LEAK: bank_account exposed in superadmin companies!"
        assert 'employees_list' not in c, "LEAK: employees_list exposed in superadmin companies!"
    print("✅ Privacy Shield Verified: Zero employee confidential details in companies list")

    # 1.4 Test status transition by Super Admin
    # Suspend company
    resp = client.put(f'/api/super-admin/companies/{cid}/status', json={
        'status': 'suspended',
        'reason': 'Test compliance verification suspension'
    })
    assert resp.status_code == 200, f"Suspend failed: {resp.get_json()}"
    print(f"✅ Workspace #{cid} suspended successfully")

    # Re-activate company
    resp = client.put(f'/api/super-admin/companies/{cid}/status', json={
        'status': 'active',
        'reason': 'Audit review cleared'
    })
    assert resp.status_code == 200, f"Activate failed: {resp.get_json()}"
    print(f"✅ Workspace #{cid} re-activated successfully")

    # 1.5 Test platform audit logs
    resp = client.get('/api/super-admin/audit')
    assert resp.status_code == 200, f"Platform audit failed: {resp.get_json()}"
    audit_data = resp.get_json()
    print(f"✅ Platform Audit fetched: {audit_data['total']} global events logged")

    # 1.6 Verify Super Admin CANNOT access tenant payroll or employee endpoints
    resp = client.get('/api/payroll/periods')
    assert resp.status_code in [401, 403, 404] or len(resp.get_json().get('periods', [])) == 0, "Super admin improperly accessed tenant payroll periods!"
    print("✅ Strict Multi-Tenant Isolation Verified: Super Admin cannot view company internal payroll periods")

    # Logout Super Admin
    client.post('/api/auth/logout')

    print("\n=======================================================")
    print("💼 2. TESTING REAL PAYROLL END-TO-END WORKFLOW")
    print("=======================================================")

    # 2.1 Login as Company Admin
    resp = client.post('/api/auth/login', json={
        'email': 'admin@veriq.io',
        'password': 'Password@123'
    })
    if resp.status_code != 200:
        # Fallback to test with goswamianushka28@gmail.com
        resp = client.post('/api/auth/login', json={
            'email': 'goswamianushka28@gmail.com',
            'password': 'Password@123'
        })
    assert resp.status_code == 200, f"Company Admin login failed: {resp.get_json()}"
    admin_user = resp.get_json()['user']
    company_id = admin_user['company_id']
    print(f"✅ Company Admin logged in: {admin_user['email']} (Company #{company_id})")

    # Ensure company has at least one active employee with a base salary
    with app.app_context():
        emp = Employee.query.filter_by(company_id=company_id).first()
        if not emp:
            emp = Employee(
                company_id=company_id,
                first_name="Harshit",
                last_name="Sanwal",
                email="harshit.test@veriq.io",
                employee_id_number="EMP-9901",
                base_salary=Decimal('75000.00'),
                currency="USD",
                employment_status="active"
            )
            db.session.add(emp)
            db.session.commit()
        else:
            if not emp.base_salary or emp.base_salary <= Decimal('0.00'):
                emp.base_salary = Decimal('65000.00')
                db.session.commit()
        emp_id = emp.id
        emp_email = emp.email
        print(f"✅ Active Employee: {emp.full_name} ({emp.employee_id_number}), Base Salary: ${emp.base_salary}")

    # 2.2 Create a Payroll Period
    period_name = f"Test Period {os.urandom(3).hex().upper()}"
    resp = client.post('/api/payroll/periods', json={
        'name': period_name,
        'start_date': '2026-11-01',
        'end_date': '2026-11-30'
    })
    assert resp.status_code == 201, f"Create period failed: {resp.get_json()}"
    period = resp.get_json()['period']
    period_id = period['id']
    print(f"✅ Payroll Period created: '{period_name}' (ID: #{period_id}), Status: {period['status']}")

    # 2.3 Calculate Payroll for the Period
    resp = client.post(f'/api/payroll/periods/{period_id}/calculate')
    assert resp.status_code == 200, f"Calculate payroll failed: {resp.get_json()}"
    calc_res = resp.get_json()
    print(f"✅ Period Payroll Calculated: {calc_res['calculated_entries']} entries, Gross: ${calc_res['total_gross']}, Net: ${calc_res['total_net']}")

    # 2.4 Verify Period Details and Entries
    resp = client.get(f'/api/payroll/periods/{period_id}')
    assert resp.status_code == 200, f"Get period details failed: {resp.get_json()}"
    entries = resp.get_json()['entries']
    assert len(entries) > 0, "No payroll entries found after calculation!"
    entry = entries[0]
    entry_id = entry['id']
    print(f"✅ Payroll Entry Verified: #{entry_id} for Employee #{entry['employee_id']}, Base Pay: ${entry['base_salary']}, Net: ${entry['net_salary']}")

    # 2.5 Update/Adjust entry (simulate adjustment)
    resp = client.put(f'/api/payroll/entries/{entry_id}', json={
        'allowances': 2500.00,
        'deductions': 1200.00,
        'notes': 'Quarterly performance bonus and standard healthcare deduction'
    })
    assert resp.status_code == 200, f"Update entry failed: {resp.get_json()}"
    updated_entry = resp.get_json()['entry']
    assert updated_entry['total_allowances'] == 2500.0
    assert updated_entry['total_deductions'] == 1200.0
    print(f"✅ Entry Adjusted: Gross: ${updated_entry['gross_salary']}, Net: ${updated_entry['net_salary']}")

    # 2.6 Transition Period status to Approved
    resp = client.post(f'/api/payroll/periods/{period_id}/transition', json={
        'target_status': 'approved'
    })
    assert resp.status_code == 200, f"Approve period failed: {resp.get_json()}"
    print(f"✅ Payroll Period transitioned to APPROVED")

    # 2.7 Transition Period status to Finalized
    resp = client.post(f'/api/payroll/periods/{period_id}/transition', json={
        'target_status': 'finalized'
    })
    assert resp.status_code == 200, f"Finalize period failed: {resp.get_json()}"
    print(f"✅ Payroll Period transitioned to FINALIZED")

    # 2.8 Verify Payslip was generated
    resp = client.get('/api/payroll/payslips')
    assert resp.status_code == 200, f"Get payslips failed: {resp.get_json()}"
    payslips = resp.get_json()['payslips']
    matching_slip = next((s for s in payslips if s['payroll_entry_id'] == entry_id), None)
    assert matching_slip is not None, "Payslip was not automatically generated upon finalization!"
    slip_id = matching_slip['id']
    print(f"✅ Payslip Verified: ID #{slip_id}, Payslip #: {matching_slip['payslip_number']}, Net: ${matching_slip['net_salary']}")

    # 2.9 Record Payment Confirmation
    txn_ref = f"ACH-{os.urandom(4).hex().upper()}"
    resp = client.post(f'/api/payroll/entries/{entry_id}/payment', json={
        'status': 'paid',
        'method': 'Direct Deposit ACH',
        'reference': txn_ref,
        'notes': 'Federal Reserve ACH clearing confirmed'
    })
    assert resp.status_code == 200, f"Record payment failed: {resp.get_json()}"
    pay_rec = resp.get_json()['payment_record']
    assert pay_rec['payment_status'] == 'paid'
    assert pay_rec['transaction_reference'] == txn_ref
    print(f"✅ Payment Execution Confirmed: Status='paid', Ref='{txn_ref}', Method='Direct Deposit ACH'")

    # 2.10 Verify Individual Payslip API
    resp = client.get(f'/api/payroll/payslips/{slip_id}')
    assert resp.status_code == 200, f"Get individual payslip failed: {resp.get_json()}"
    slip_details = resp.get_json()['payslip']
    assert slip_details['payment_status'] == 'paid'
    assert slip_details['payment_reference'] == txn_ref
    print(f"✅ Payslip details verified with live payment reference")

    print("\n=======================================================")
    print("🎉 ALL SUPER ADMIN & PAYROLL TESTS PASSED WITH 100% SUCCESS!")
    print("=======================================================\n")

if __name__ == '__main__':
    run_tests()

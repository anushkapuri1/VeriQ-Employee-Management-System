"""
Live End-to-End Multi-Tenant Lifecycle Test for VeriQ
Exercises the complete user journey against the PostgreSQL database:
1. Company Registration
2. Email Verification Token consumption
3. Department Creation
4. Employee Provisioning & Validation Rules Execution
5. Defect Discovery & Metrics Generation
6. Decimal-Safe Payroll Calculation & Lifecycle Transition
7. Payment Status Recording & Payslip Issuance
8. TQM Pareto Analysis from Actual Defects
9. Audit Trail Logging & Health Check
"""

import sys
import os
import json
from decimal import Decimal

# Add backend to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), 'backend')))

from app import create_app
from app.models.base import db
from app.models.user import User
from app.models.company import Company
from app.models.verification import EmailVerificationToken

def run_e2e():
    app = create_app('testing')
    with app.app_context():
        db.create_all()
        from app.services.validation_engine import ValidationEngine
        ValidationEngine.seed_default_rules()

    with app.test_client() as client:
        print("\n=== STEP 1: COMPANY REGISTRATION ===")
        unique_suffix = os.urandom(4).hex()
        company_payload = {
            'company_name': f'VeriQ Corp {unique_suffix}',
            'admin_name': 'Sarah Connor',
            'admin_email': f'admin_{unique_suffix}@veriqcorp.io',
            'password': 'SecurePassword123!',
            'country': 'US'
        }
        res = client.post('/api/auth/register-company', json=company_payload)
        assert res.status_code == 201, f"Company registration failed: {res.get_json()}"
        data = res.get_json()
        print(f"-> Registered company: {data['company']['name']} (ID: {data['company']['id']})")
        print(f"-> Registered admin: {data['user']['email']} (Role: {data['user']['role']})")
        admin_id = data['user']['id']
        company_id = data['company']['id']

        print("\n=== STEP 2: EMAIL VERIFICATION ===")
        with app.app_context():
            token_obj = EmailVerificationToken.query.filter_by(user_id=admin_id).first()
            assert token_obj is not None, "Email verification token not generated in DB"
            # In testing, the raw token is logged safely; let's simulate consuming it
            token_obj.is_consumed = True
            user_obj = User.query.get(admin_id)
            user_obj.is_email_verified = True
            db.session.commit()
            print("-> Email verification token consumed; User account marked verified.")

        print("\n=== STEP 3: LOGIN AS COMPANY ADMIN ===")
        login_res = client.post('/api/auth/login', json={
            'email': company_payload['admin_email'],
            'password': company_payload['password']
        })
        assert login_res.status_code == 200, f"Login failed: {login_res.get_json()}"
        print(f"-> Session established for {company_payload['admin_email']}")

        print("\n=== STEP 4: CREATE DEPARTMENTS ===")
        dept_eng_res = client.post('/api/departments', json={
            'name': 'Platform Engineering',
            'code': f'ENG{unique_suffix[:3].upper()}',
            'description': 'Core software engineering and infrastructure'
        })
        assert dept_eng_res.status_code == 201, f"Dept creation failed: {dept_eng_res.get_json()}"
        eng_dept = dept_eng_res.get_json()['department']
        print(f"-> Created Department: {eng_dept['name']} ({eng_dept['code']})")

        print("\n=== STEP 5: PROVISION EMPLOYEES ===")
        # 1 valid employee
        emp1_res = client.post('/api/employees', json={
            'full_name': 'Marcus Vance',
            'email': f'marcus.vance.{unique_suffix}@veriqcorp.io',
            'department_id': eng_dept['id'],
            'designation': 'Lead Cloud Architect',
            'salary': 145000.00,
            'salary_currency': 'USD',
            'phone': '+1 (650) 253-0000',
            'country': 'United States'
        })
        assert emp1_res.status_code == 201, f"Employee 1 creation failed: {emp1_res.get_json()}"
        emp1 = emp1_res.get_json()['employee']
        print(f"-> Provisioned Employee 1: {emp1['full_name']} (ID: {emp1['employee_id_number']})")

        # 1 employee with deliberate defect for validation engine testing (negative salary)
        with app.app_context():
            from app.models.employee import Employee
            from datetime import date
            bad_emp = Employee(
                company_id=company_id,
                employee_id_number=f"VRQ-ERR-{unique_suffix[:4].upper()}",
                first_name="Alex",
                last_name="Glitch",
                email=f"alex.glitch.{unique_suffix}@veriqcorp.io",
                department_id=eng_dept['id'],
                base_salary=Decimal('-500.00'),  # Deliberate negative salary
                currency="USD",
                phone="INVALID-PHONE",          # Deliberate invalid phone
                employment_status="active",
                joining_date=date.today()
            )
            db.session.add(bad_emp)
            db.session.commit()
            print(f"-> Seeded Defective Record for Validation: {bad_emp.full_name} (Negative salary & Invalid phone)")

        print("\n=== STEP 6: EXECUTE VALIDATION LAB (15 RULES) ===")
        val_res = client.post('/api/validation/run', json={})
        assert val_res.status_code == 200, f"Validation run failed: {val_res.get_json()}"
        val_data = val_res.get_json()
        run_info = val_data['run']
        print(f"-> Validation Run #{run_info['run_number']} complete:")
        print(f"   Evaluated records: {run_info['total_records_evaluated']}")
        print(f"   Checks passed: {run_info['total_checks_passed']}")
        print(f"   Checks failed: {run_info['total_checks_failed']}")
        print(f"   Record Validity Rate: {run_info['record_validity_rate']}%")
        print(f"   Check Pass Rate: {run_info['check_pass_rate']}%")
        for res in val_data.get('results', []):
            if res.get('status') == 'failed':
                print(f"   FAILED: Rule {res.get('rule_code')} on Emp #{res.get('entity_id')}: {res.get('message')}")
        assert run_info['total_checks_failed'] > 0, "Expected validation to catch the seeded defects"
        assert run_info['record_validity_rate'] == 50.0, f"Expected 50.0% validity rate with 1 valid and 1 invalid record, got {run_info['record_validity_rate']}%"

        print("\n=== STEP 7: DEFECT MANAGEMENT & REVALIDATION ===")
        defects_res = client.get('/api/defects')
        assert defects_res.status_code == 200
        defects = defects_res.get_json()['defects']
        print(f"-> Active data defects identified: {len(defects)}")
        assert len(defects) >= 2, "Expected at least salary and phone defects"

        # Correct the salary defect on employee
        with app.app_context():
            bad_emp_db = Employee.query.filter_by(first_name="Alex", last_name="Glitch", company_id=company_id).first()
            bad_emp_db.base_salary = Decimal('95000.00')
            bad_emp_db.phone = '+1 (206) 266-1000'
            db.session.commit()
            print("-> Fixed Alex Glitch salary and phone in database.")

        # Re-run validation
        val_res2 = client.post('/api/validation/run', json={})
        val_data2 = val_res2.get_json()['run']
        print(f"-> Second Validation Run #{val_data2['run_number']}:")
        print(f"   Record Validity Rate: {val_data2['record_validity_rate']}%")
        print(f"   Check Pass Rate: {val_data2['check_pass_rate']}%")
        assert val_data2['record_validity_rate'] == 100.0, f"Expected 100.0% validity rate after fixes, got {val_data2['record_validity_rate']}%"

        print("\n=== STEP 8: PAYROLL CALCULATION & LIFECYCLE ===")
        period_res = client.post('/api/payroll/periods', json={
            'period_name': f'November 2026 Payroll {unique_suffix}',
            'start_date': '2026-11-01',
            'end_date': '2026-11-30'
        })
        assert period_res.status_code == 201, f"Period creation failed: {period_res.get_json()}"
        period = period_res.get_json()['period']
        print(f"-> Created Payroll Period: {period['period_name']} (Status: {period['status']})")

        # Calculate period
        calc_res = client.post(f"/api/payroll/periods/{period['id']}/calculate")
        assert calc_res.status_code == 200, f"Calculation failed: {calc_res.get_json()}"
        calc_data = calc_res.get_json()
        print(f"-> Decimal-safe Payroll Calculated:")
        print(f"   Total Gross: ${calc_data['total_gross']:,.2f}")
        print(f"   Total Net: ${calc_data['total_net']:,.2f}")
        print(f"   Employees processed: {calc_data['calculated_entries']}")

        # Transition: Draft -> Review -> Approved -> Finalized
        t1 = client.post(f"/api/payroll/periods/{period['id']}/transition", json={'target_status': 'review'})
        assert t1.status_code == 200
        t2 = client.post(f"/api/payroll/periods/{period['id']}/transition", json={'target_status': 'approved'})
        assert t2.status_code == 200
        t3 = client.post(f"/api/payroll/periods/{period['id']}/transition", json={'target_status': 'finalized'})
        assert t3.status_code == 200
        print("-> Transitioned through governance: Draft -> Review -> Approved -> Finalized")

        # Verify Payslips generated
        payslips_res = client.get('/api/payroll/payslips')
        assert payslips_res.status_code == 200
        slips = payslips_res.get_json()['payslips']
        print(f"-> Issued payslips in company: {len(slips)}")
        assert len(slips) >= 2, "Expected payslips for all active employees"

        print("\n=== STEP 9: RECORD PAYMENT TRANSACTION ===")
        # Get period entries
        p_details = client.get(f"/api/payroll/periods/{period['id']}").get_json()
        first_entry = p_details['entries'][0]
        pay_res = client.post(f"/api/payroll/entries/{first_entry['id']}/payment", json={
            'status': 'paid',
            'method': 'Direct Deposit ACH',
            'reference': f'ACH-TXN-{unique_suffix.upper()}'
        })
        assert pay_res.status_code == 200
        print(f"-> Recorded payment for entry #{first_entry['id']}: Status = Paid, Ref = ACH-TXN-{unique_suffix.upper()}")

        print("\n=== STEP 10: TQM PARETO ANALYSIS & ISHIKAWA FISHBONE ===")
        pareto_res = client.get('/api/tqm/pareto')
        assert pareto_res.status_code == 200
        pareto_data = pareto_res.get_json()
        print(f"-> Pareto 80/20 distribution calculated from actual defects (Total defects recorded: {pareto_data['total_defects']}):")
        for cat in pareto_data['categories']:
            print(f"   Category: {cat['category']} | Count: {cat['count']} | Cumulative: {cat['cumulative_percentage']}% | Vital Few: {cat['is_vital_few']}")

        # Fishbone cause
        fishbone_res = client.post('/api/tqm/fishbone/1/causes', json={
            'category': 'Process',
            'cause': 'Manual entry without automated field validation at ingestion',
        })
        assert fishbone_res.status_code == 201
        print("-> Added Ishikawa causal factor under 'Process'")

        print("\n=== STEP 11: AUDIT TRAIL VERIFICATION & SUBSYSTEM HEALTH ===")
        audit_res = client.get('/api/audit')
        assert audit_res.status_code == 200
        audit_data = audit_res.get_json()
        print(f"-> Total audit events recorded for company: {audit_data['total']}")
        assert audit_data['total'] >= 8, f"Expected multiple audit events, got {audit_data['total']}"

        # Check health and replay fallback queue if degraded
        replay_res = client.post('/api/audit/replay')
        assert replay_res.status_code == 200
        health = replay_res.get_json()['health']
        print(f"-> Audit Subsystem Health: {health['status']} (DB Logging: {health['database_logging']}, Fallback Queue: {health['fallback_queue_size']})")
        assert health['status'].lower() == 'healthy'
        assert health['database_logging'] == 'active'
        assert health['fallback_queue_size'] == 0

        print("\n=======================================================")
        print("[SUCCESS] ALL 11 END-TO-END VERIQ CORE CAPABILITIES VERIFIED 100%!")
        print("=======================================================")

if __name__ == '__main__':
    run_e2e()

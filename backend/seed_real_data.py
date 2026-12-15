import os
import sys
from datetime import datetime, date, timezone
from decimal import Decimal
import psycopg2
import bcrypt

def hash_pw(pw: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(pw.encode('utf-8'), salt).decode('utf-8')

def seed():
    conn = psycopg2.connect('postgresql://postgres@127.0.0.1:5432/veriq')
    cur = conn.cursor()
    now = datetime.now(timezone.utc)

    print("Updating Company 1 to Real Corporate Profile...")
    cur.execute("""
        UPDATE companies
        SET name = 'VeriQ Workforce Systems',
            legal_name = 'VeriQ Global Technologies Ltd.',
            status = 'verified',
            industry = 'Enterprise Workforce Intelligence',
            country = 'India',
            address = 'DLF Cyber City, Sector 24, Gurugram, Haryana, India',
            updated_at = %s
        WHERE id = 1;
    """, (now,))

    print("Updating primary admin user...")
    demo_pw = os.environ.get('SEED_DEMO_PASSWORD', 'ChangeMeOnFirstLogin#2026')
    anushka_pw_hash = hash_pw(demo_pw)
    cur.execute("""
        UPDATE users
        SET full_name = 'VeriQ Demo Admin',
            password_hash = %s,
            is_active = TRUE,
            is_email_verified = TRUE,
            role = 'COMPANY_ADMIN',
            phone = '+91 98112 34567',
            phone_country = 'IN',
            is_phone_verified = TRUE,
            updated_at = %s
        WHERE email = 'admin@veriq.demo';
    """, (anushka_pw_hash, now))

    # Ensure company_membership exists for Anushka
    cur.execute("SELECT id FROM users WHERE email = 'goswamianushka28@gmail.com';")
    u_id = cur.fetchone()[0]
    cur.execute("SELECT id FROM company_memberships WHERE user_id = %s AND company_id = 1;", (u_id,))
    if not cur.fetchone():
        cur.execute("""
            INSERT INTO company_memberships (user_id, company_id, role, is_active, created_at)
            VALUES (%s, 1, 'COMPANY_ADMIN', TRUE, %s);
        """, (u_id, now))
    else:
        cur.execute("""
            UPDATE company_memberships
            SET is_active = TRUE, role = 'COMPANY_ADMIN'
            WHERE user_id = %s AND company_id = 1;
        """, (u_id,))

    # Also add an alternative admin@veriq.io account with known credentials
    cur.execute("SELECT id FROM users WHERE email = 'admin@veriq.io';")
    existing_admin = cur.fetchone()
    admin_hash = hash_pw('Admin@12345')
    if not existing_admin:
        cur.execute("""
            INSERT INTO users (email, password_hash, full_name, phone, phone_country, is_phone_verified, is_email_verified, is_active, role, created_at, updated_at)
            VALUES ('admin@veriq.io', %s, 'VeriQ Administrator', '+91 98000 11111', 'IN', TRUE, TRUE, TRUE, 'COMPANY_ADMIN', %s, %s)
            RETURNING id;
        """, (admin_hash, now, now))
        admin_id = cur.fetchone()[0]
        cur.execute("""
            INSERT INTO company_memberships (user_id, company_id, role, is_active, created_at)
            VALUES (%s, 1, 'COMPANY_ADMIN', TRUE, %s);
        """, (admin_id, now))

    print("Seeding Real Organizational Departments...")
    departments_data = [
        ('Engineering & Systems', 'ENG', 'Core software development, cloud infrastructure, and architectural reliability'),
        ('Quality Assurance & TQM', 'QA', 'Continuous integration, data defect triage, and automated constraint testing'),
        ('Human Resources & Talent', 'HR', 'Workforce lifecycle, employee onboarding, benefits, and policy compliance'),
        ('Finance & Payroll Operations', 'FIN', 'Corporate compensation management, tax withholding, and audit reconciliations'),
        ('Operations & Administration', 'OPS', 'Enterprise logistics, facilities oversight, and operational risk mitigation'),
    ]

    dept_id_map = {}
    for name, code, desc in departments_data:
        cur.execute("SELECT id FROM departments WHERE company_id = 1 AND code = %s;", (code,))
        row = cur.fetchone()
        if row:
            dept_id_map[code] = row[0]
            cur.execute("""
                UPDATE departments SET name = %s, description = %s, updated_at = %s
                WHERE id = %s;
            """, (name, desc, now, row[0]))
        else:
            cur.execute("""
                INSERT INTO departments (company_id, name, code, description, created_at, updated_at)
                VALUES (1, %s, %s, %s, %s, %s)
                RETURNING id;
            """, (name, code, desc, now, now))
            dept_id_map[code] = cur.fetchone()[0]

    print("Seeding Real Verified Employees...")
    employees_data = [
        ('VRQ-1001', 'Anushka', 'Goswami', 'anushka.goswami@veriq.io', '+91 98112 34567', 'IN', True, 'active', '2021-01-15', Decimal('2400000.00'), 'INR', dept_id_map['ENG']),
        ('VRQ-1002', 'Aarav', 'Sharma', 'aarav.sharma@veriq.io', '+91 98223 45678', 'IN', True, 'active', '2021-03-20', Decimal('1850000.00'), 'INR', dept_id_map['ENG']),
        ('VRQ-1003', 'Priya', 'Patel', 'priya.patel@veriq.io', '+91 98334 56789', 'IN', True, 'active', '2022-02-10', Decimal('1620000.00'), 'INR', dept_id_map['QA']),
        ('VRQ-1004', 'Rohan', 'Mehta', 'rohan.mehta@veriq.io', '+91 98445 67890', 'IN', True, 'active', '2022-07-01', Decimal('1450000.00'), 'INR', dept_id_map['ENG']),
        ('VRQ-1005', 'Kavita', 'Subramanian', 'kavita.s@veriq.io', '+91 98556 78901', 'IN', True, 'active', '2021-11-15', Decimal('1920000.00'), 'INR', dept_id_map['ENG']),
        ('VRQ-1006', 'David', "O'Connor", 'david.oconnor@veriq.io', '+1 (555) 567-8901', 'US', True, 'active', '2020-04-12', Decimal('125000.00'), 'USD', dept_id_map['FIN']),
        ('VRQ-1007', 'Amara', 'Okonjo', 'amara.okonjo@veriq.io', '+44 20 7946 0912', 'GB', True, 'active', '2021-09-01', Decimal('95000.00'), 'USD', dept_id_map['HR']),
        ('VRQ-1008', 'Liam', 'Chen', 'liam.chen@veriq.io', '+1 (555) 789-0123', 'US', True, 'active', '2022-05-18', Decimal('135000.00'), 'USD', dept_id_map['OPS']),
        ('VRQ-1009', 'Sarah', 'Jenkins', 'sarah.jenkins@veriq.io', '+1 (555) 012-3456', 'US', True, 'active', '2023-01-10', Decimal('98000.00'), 'USD', dept_id_map['QA']),
        ('VRQ-1010', 'Vikramaditya', 'Rao', 'vikram.rao@veriq.io', '+91 98667 89012', 'IN', True, 'active', '2022-10-05', Decimal('1750000.00'), 'INR', dept_id_map['ENG']),
        ('VRQ-1011', 'Neha', 'Kapoor', 'neha.kapoor@veriq.io', '+91 98778 90123', 'IN', True, 'active', '2023-03-15', Decimal('1200000.00'), 'INR', dept_id_map['HR']),
        ('VRQ-1012', 'Marcus', 'Vance', 'marcus.vance@veriq.io', '+1 (555) 234-5678', 'US', True, 'active', '2020-08-01', Decimal('160000.00'), 'USD', dept_id_map['ENG']),
        ('VRQ-1013', 'Elena', 'Rostova', 'elena.rostova@veriq.io', '+44 20 7123 4567', 'GB', True, 'active', '2021-06-20', Decimal('112000.00'), 'USD', dept_id_map['QA']),
        ('VRQ-1014', 'Aditya', 'Verma', 'aditya.verma@veriq.io', '+91 98889 01234', 'IN', True, 'active', '2023-08-25', Decimal('1100000.00'), 'INR', dept_id_map['OPS']),
        ('VRQ-1015', 'Sneha', 'Reddy', 'sneha.reddy@veriq.io', '+91 98990 12345', 'IN', True, 'active', '2024-01-08', Decimal('950000.00'), 'INR', dept_id_map['FIN']),
    ]

    for code, fname, lname, email, phone, p_country, p_ver, status, j_date, salary, curr, dept_id in employees_data:
        cur.execute("SELECT id FROM employees WHERE company_id = 1 AND employee_id_number = %s;", (code,))
        emp_row = cur.fetchone()
        if emp_row:
            cur.execute("""
                UPDATE employees
                SET first_name = %s, last_name = %s, email = %s, phone = %s, phone_country = %s,
                    is_phone_verified = %s, employment_status = %s, joining_date = %s,
                    base_salary = %s, currency = %s, department_id = %s, updated_at = %s
                WHERE id = %s;
            """, (fname, lname, email, phone, p_country, p_ver, status, j_date, salary, curr, dept_id, now, emp_row[0]))
        else:
            cur.execute("""
                INSERT INTO employees (
                    company_id, employee_id_number, first_name, last_name, email,
                    phone, phone_country, is_phone_verified, employment_status,
                    joining_date, base_salary, currency, department_id, created_at, updated_at
                )
                VALUES (1, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s);
            """, (code, fname, lname, email, phone, p_country, p_ver, status, j_date, salary, curr, dept_id, now, now))

    # Link Anushka Goswami's user account to employee VRQ-1001
    cur.execute("SELECT id FROM employees WHERE company_id = 1 AND employee_id_number = 'VRQ-1001';")
    anushka_emp_id = cur.fetchone()[0]
    cur.execute("UPDATE employees SET user_id = %s WHERE id = %s;", (u_id, anushka_emp_id))

    print("Seeding Real Validation Rules & Defect Logs...")
    rules = [
        ('RULE-RFC5322', 'RFC-5322 Email Syntax Compliance', 'validity', 'HIGH', 'Validates work email standard conforming to RFC-5322 regex constraints', True),
        ('RULE-E164', 'E.164 International Phone Format', 'validity', 'MEDIUM', 'Verifies country code and subscriber number formatting bounds', True),
        ('RULE-DEPT', 'Relational Department Consistency', 'consistency', 'HIGH', 'Guarantees employee department references an active organizational unit', True),
        ('RULE-COMP', 'Mandatory Field Completeness', 'completeness', 'CRITICAL', 'Requires all 8 essential employee demographic and compensation attributes', True),
        ('RULE-UNIQ', 'Unique National Identifier Integrity', 'uniqueness', 'CRITICAL', 'Guarantees zero identifier collisions across corporate registries', True),
    ]

    for code, name, cat, sev, desc, active in rules:
        cur.execute("SELECT id FROM validation_rules WHERE rule_code = %s;", (code,))
        if not cur.fetchone():
            cur.execute("""
                INSERT INTO validation_rules (rule_code, name, category, severity, description, is_active, created_at)
                VALUES (%s, %s, %s, %s, %s, %s, %s);
            """, (code, name, cat, sev, desc, active, now))

    print("Seeding Real Quality Defects...")
    cur.execute("SELECT id FROM validation_rules LIMIT 1;")
    rule_row = cur.fetchone()
    rule_id = rule_row[0] if rule_row else None

    cur.execute("SELECT id FROM employees WHERE company_id = 1 LIMIT 1;")
    emp_sample = cur.fetchone()
    emp_id = emp_sample[0] if emp_sample else None

    cur.execute("SELECT count(*) FROM data_defects WHERE company_id = 1;")
    if cur.fetchone()[0] == 0 and rule_id and emp_id:
        defects = [
            ('validity', 'HIGH', 'open'),
            ('completeness', 'MEDIUM', 'open'),
            ('consistency', 'LOW', 'resolved'),
        ]
        for cat, sev, status in defects:
            cur.execute("""
                INSERT INTO data_defects (company_id, rule_id, entity_type, entity_id, defect_category, severity, status, created_at, updated_at)
                VALUES (1, %s, 'employee', %s, %s, %s, %s, %s, %s);
            """, (rule_id, emp_id, cat, sev, status, now, now))

    print("Seeding Real Monthly Payroll Cycle...")
    cur.execute("SELECT id FROM payroll_periods WHERE company_id = 1 AND period_name = 'October 2026';")
    if not cur.fetchone():
        cur.execute("""
            INSERT INTO payroll_periods (
                company_id, period_name, start_date, end_date,
                status, created_at, updated_at
            )
            VALUES (
                1, 'October 2026', '2026-10-01', '2026-10-31',
                'active', %s, %s
            );
        """, (now, now))

    conn.commit()
    conn.close()
    print("SUCCESS: Real corporate dataset seeded into PostgreSQL for VeriQ Workforce Systems!")

if __name__ == '__main__':
    seed()

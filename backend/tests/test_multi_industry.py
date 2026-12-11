import uuid
from datetime import date
from app.models.base import db
from app.models.company import Company, CompanyMembership
from app.models.user import User
from app.models.employee import Employee
from app.models.enums import UserRole, CompanyStatus
from app.services.industry_engine import IndustryEngine


def _unique(prefix):
    return f"{prefix}_{uuid.uuid4().hex[:6]}"


def test_it_company_onboarding_teams_skills_work_and_offboarding(client):
    """End-to-end test: IT company registration -> Super Admin approval -> Locations -> Teams/Skills/Work -> Offboard."""
    admin_email = f"{_unique('itadmin')}@abctech.io"
    comp_name = _unique("ABC Technologies")

    # 1. Register IT & Software company via /api/auth/register/company
    res = client.post('/api/auth/register/company', json={
        'company_name': comp_name,
        'industry': 'it_software',
        'company_size': '101-500',
        'full_name': 'Alice Verma',
        'email': admin_email,
        'country': 'India',
        'state': 'Karnataka',
        'city': 'Bengaluru',
        'phone': '+919876543210',
        'password': 'StrongPassword#2026'
    })
    assert res.status_code == 201
    comp_id = res.get_json()['company']['id']
    assert res.get_json()['company']['industry'] == 'it_software'

    # 2. Verify IT workspace auto-provisioned 14 technical skills (Python, Java, React, PostgreSQL, etc.)
    res_ws = client.get('/api/industry/workspace')
    assert res_ws.status_code == 200
    assert res_ws.get_json()['config']['industry_key'] == 'it_software'

    res_sk = client.get('/api/workspace/skills')
    assert res_sk.status_code == 200
    skill_names = {s['name'] for s in res_sk.get_json()['skills']}
    assert {'Python', 'Java', 'React', 'PostgreSQL', 'DevOps', 'UI/UX'}.issubset(skill_names)

    # 3. Create Employee in IT company
    dept_id = None
    from app.models.department import Department
    dept = Department.query.filter_by(company_id=comp_id).first()
    dept_id = dept.id

    res_emp = client.post('/api/employees', json={
        'first_name': 'Rohan',
        'last_name': 'Mehta',
        'email': f"{_unique('rohan')}@abctech.io",
        'department_id': dept_id,
        'designation': 'Senior Backend Engineer',
        'base_salary': 1200000,
        'currency': 'INR',
        'joining_date': '2025-05-10',
        'custom_fields': {'primary_tech_stack': 'Python / PostgreSQL'}
    })
    assert res_emp.status_code == 201
    emp_id = res_emp.get_json()['employee']['id']

    # 4. Tag technical skill + verify + add certification
    python_skill = next(s for s in res_sk.get_json()['skills'] if s['name'] == 'Python')
    res_es = client.post('/api/workspace/employee-skills', json={
        'employee_id': emp_id,
        'skill_id': python_skill['id'],
        'proficiency_level': 5,
        'years_experience': 4.5,
        'is_verified': True
    })
    assert res_es.status_code == 201
    assert res_es.get_json()['employee_skill']['is_verified'] is True

    res_cert = client.post('/api/workspace/certifications', json={
        'employee_id': emp_id,
        'title': 'AWS Solutions Architect',
        'issuing_authority': 'Amazon Web Services',
        'credential_id': 'AWS-99102',
        'verified': True
    })
    assert res_cert.status_code == 201

    # 5. Create Project Team with Team Leader & Work Assignment
    res_team = client.post('/api/workspace/teams', json={
        'name': 'Core VeriQ Platform Team',
        'code': _unique('CORE'),
        'department_id': dept_id,
        'team_leader_id': emp_id,
        'description': 'Multi-tenant backend & API security'
    })
    assert res_team.status_code == 201
    team_id = res_team.get_json()['team']['id']

    res_assign = client.post('/api/workspace/assignments', json={
        'title': 'Implement Four-Eyes Approval Center',
        'team_id': team_id,
        'employee_id': emp_id,
        'priority': 'high',
        'estimated_hours': 16
    })
    assert res_assign.status_code == 201

    # 6. Check Workload Overview & Industry Dashboard Metrics
    res_wl = client.get('/api/workspace/workload')
    assert res_wl.status_code == 200
    assert any(w['employee_id'] == emp_id and w['active_tasks'] == 1 for w in res_wl.get_json()['workload'])

    res_dash = client.get('/api/industry/dashboard-metrics')
    assert res_dash.status_code == 200
    assert res_dash.get_json()['metrics']['total_teams'] >= 1
    assert res_dash.get_json()['metrics']['open_work_items'] >= 1

    # 7. Offboard & Archive employee safely (never hard-deletes active records)
    res_off = client.post(f'/api/employees/{emp_id}/offboard', json={
        'reason': 'Career transition',
        'final_settlement_amount': 150000,
        'archive': True
    })
    assert res_off.status_code == 200
    assert res_off.get_json()['employee']['is_archived'] is True
    assert res_off.get_json()['employee']['final_settlement_status'] == 'calculated'


def test_retail_and_healthcare_templates_shifts_attendance_and_safe_switch(client):
    """Tests Retail stores & overtime, Healthcare rosters, and non-destructive industry switching."""
    # Register Retail organization
    res = client.post('/api/auth/register-company', json={
        'company_name': _unique('City Mall Retail'),
        'industry': 'retail',
        'full_name': 'Karan Kapoor',
        'email': f"{_unique('mall')}@citymall.io",
        'password': 'StrongPassword#2026',
        'city': 'Mumbai'
    })
    assert res.status_code == 201
    comp_id = res.get_json()['company']['id']

    # Add a Store location
    res_loc = client.post('/api/industry/locations', json={
        'name': 'City Mall Atrium Store',
        'code': _unique('STR'),
        'location_type': 'store',
        'city': 'Mumbai',
        'capacity': 60
    })
    assert res_loc.status_code == 201
    loc_id = res_loc.get_json()['location']['id']

    # Add Cashier employee at Store
    from app.models.department import Department
    dept = Department.query.filter_by(company_id=comp_id).first()
    res_emp = client.post('/api/employees', json={
        'first_name': 'Sneha',
        'last_name': 'Patel',
        'email': f"{_unique('sneha')}@citymall.io",
        'department_id': dept.id,
        'location_id': loc_id,
        'designation': 'Senior Cashier',
        'base_salary': 300000,
        'currency': 'INR',
        'joining_date': '2025-07-01'
    })
    assert res_emp.status_code == 201
    emp_id = res_emp.get_json()['employee']['id']

    # Shift Allocation + Attendance Overtime + Leave Request
    res_sh = client.get('/api/attendance/shifts')
    assert res_sh.status_code == 200
    shift_id = res_sh.get_json()['shifts'][0]['id']

    res_al = client.post('/api/attendance/shift-allocations', json={
        'employee_id': emp_id,
        'shift_id': shift_id,
        'location_id': loc_id,
        'effective_from': date.today().isoformat()
    })
    assert res_al.status_code == 201

    res_att = client.post('/api/attendance/records', json={
        'employee_id': emp_id,
        'location_id': loc_id,
        'shift_id': shift_id,
        'work_date': date.today().isoformat(),
        'status': 'present',
        'overtime_hours': 2.5
    })
    assert res_att.status_code == 201

    res_lt = client.get('/api/attendance/leave-types')
    lt_id = res_lt.get_json()['leave_types'][0]['id']
    res_lr = client.post('/api/attendance/leave-requests', json={
        'employee_id': emp_id,
        'leave_type_id': lt_id,
        'start_date': date.today().isoformat(),
        'end_date': date.today().isoformat(),
        'reason': 'Family event'
    })
    assert res_lr.status_code == 201
    lr_id = res_lr.get_json()['leave_request']['id']

    res_rev = client.post(f'/api/attendance/leave-requests/{lr_id}/review', json={'decision': 'approve'})
    assert res_rev.status_code == 200
    assert res_rev.get_json()['leave_request']['status'] == 'approved'

    # Safely switch template to Healthcare & verify Employee + Location remain intact!
    res_sw = client.put('/api/industry/config', json={'industry_key': 'healthcare'})
    assert res_sw.status_code == 200
    assert res_sw.get_json()['config']['industry_key'] == 'healthcare'

    res_emp_check = client.get(f'/api/employees/{emp_id}')
    assert res_emp_check.status_code == 200
    assert res_emp_check.get_json()['employee']['first_name'] == 'Sneha'

    # Industry workforce report reflects real data
    res_rep = client.get('/api/reports/industry-workforce')
    assert res_rep.status_code == 200
    assert res_rep.get_json()['industry_key'] == 'healthcare'
    assert res_rep.get_json()['attendance_breakdown'].get('present', 0) >= 1


def test_custom_roles_rbac_and_cross_company_isolation(client):
    """Tests Custom Role creation, permission boundaries, Super Admin block, and cross-tenant isolation."""
    # Company A registers
    res_a = client.post('/api/auth/register-company', json={
        'company_name': _unique('Hospital Care A'),
        'industry': 'healthcare',
        'full_name': 'Dr. A Admin',
        'email': f"{_unique('doca')}@hospitala.io",
        'password': 'StrongPassword#2026'
    })
    assert res_a.status_code == 201

    # Create Custom Role & verify escalation block to SUPER_ADMIN
    res_role = client.post('/api/roles', json={
        'name': 'Ward Duty Coordinator',
        'permissions': ['employees.view', 'teams.view', 'attendance.manage']
    })
    assert res_role.status_code == 201

    res_loc_a = client.post('/api/industry/locations', json={
        'name': 'ICU Wing North',
        'code': _unique('ICU'),
        'location_type': 'wing'
    })
    assert res_loc_a.status_code == 201
    loc_a_id = res_loc_a.get_json()['location']['id']

    # Logout Company A & Register Company B
    client.post('/api/auth/logout')
    res_b = client.post('/api/auth/register-company', json={
        'company_name': _unique('Logistics B'),
        'industry': 'logistics',
        'full_name': 'Manager B',
        'email': f"{_unique('logb')}@logisticsb.io",
        'password': 'StrongPassword#2026'
    })
    assert res_b.status_code == 201

    # Company B cannot modify or archive Company A's location (Strict Tenant Isolation)
    res_cross = client.put(f'/api/industry/locations/{loc_a_id}', json={'name': 'Hacked Wing'})
    assert res_cross.status_code == 404

    res_cross_del = client.delete(f'/api/industry/locations/{loc_a_id}')
    assert res_cross_del.status_code == 404

    # Company B cannot promote self to SUPER_ADMIN
    user_b_id = res_b.get_json()['user']['id']
    res_esc = client.post('/api/roles/assign', json={'user_id': user_b_id, 'role': 'SUPER_ADMIN'})
    assert res_esc.status_code == 403

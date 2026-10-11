import io
from app.models.department import Department
from app.models.employee import Employee
from app.models.audit_log import AuditLog

def get_test_department_id(app):
    with app.app_context():
        dept = Department.query.filter_by(name='Engineering').first()
        return dept.id if dept else 1

def build_employee_payload(app, email='test.engineer@veriq.test', **overrides):
    payload = {
        'full_name': 'Test Engineer',
        'email': email,
        'phone': '+1 (555) 765-4321',
        'department_id': get_test_department_id(app),
        'designation': 'Software QA Specialist',
        'joining_date': '2023-01-15',
        'salary': 85000,
        'status': 'Active'
    }
    payload.update(overrides)
    return payload

def test_employee_creation_and_persistence(auth_client, app):
    payload = build_employee_payload(app, email='persist.create@veriq.test')
    response = auth_client.post('/api/employees', json=payload)
    assert response.status_code == 201
    body = response.get_json()
    assert 'employee' in body
    assert body['employee']['email'] == 'persist.create@veriq.test'
    assert body['employee']['employee_id'].startswith('VRQ-')

    # Verify directly in database
    with app.app_context():
        emp = Employee.query.filter_by(email='persist.create@veriq.test').first()
        assert emp is not None
        assert emp.full_name == 'Test Engineer'

def test_duplicate_email_rejection(auth_client, app):
    payload = build_employee_payload(app, email='dup.check@veriq.test')
    res1 = auth_client.post('/api/employees', json=payload)
    assert res1.status_code == 201

    res2 = auth_client.post('/api/employees', json=payload)
    assert res2.status_code == 422
    data = res2.get_json()
    assert 'email' in data['errors']

def test_invalid_email_format_rejection(auth_client, app):
    payload = build_employee_payload(app, email='invalid-email-address')
    response = auth_client.post('/api/employees', json=payload)
    assert response.status_code == 422
    assert 'email' in response.get_json()['errors']

def test_invalid_phone_rejection(auth_client, app):
    payload = build_employee_payload(app, email='badphone@veriq.test', phone='123')
    response = auth_client.post('/api/employees', json=payload)
    assert response.status_code == 422
    assert 'phone' in response.get_json()['errors']

def test_negative_salary_rejection(auth_client, app):
    payload = build_employee_payload(app, email='negsalary@veriq.test', salary=-25000)
    response = auth_client.post('/api/employees', json=payload)
    assert response.status_code == 422
    assert 'salary' in response.get_json()['errors']

def test_missing_required_fields_rejection(auth_client, app):
    payload = build_employee_payload(app, email='noname@veriq.test')
    payload.pop('full_name')
    response = auth_client.post('/api/employees', json=payload)
    assert response.status_code == 422
    assert 'full_name' in response.get_json()['errors']

def test_future_joining_date_rejection(auth_client, app):
    payload = build_employee_payload(app, email='future@veriq.test', joining_date='2099-12-31')
    response = auth_client.post('/api/employees', json=payload)
    assert response.status_code == 422
    assert 'joining_date' in response.get_json()['errors']

def test_audit_log_generated_on_create(auth_client, app):
    payload = build_employee_payload(app, email='audit.check@veriq.test')
    auth_client.post('/api/employees', json=payload)

    with app.app_context():
        log = AuditLog.query.filter_by(action='CREATE', entity_type='Employee')\
            .order_by(AuditLog.id.desc()).first()
        assert log is not None
        assert 'audit.check@veriq.test' in str(log.new_values)

def test_employee_update(auth_client, app):
    payload = build_employee_payload(app, email='update.me@veriq.test')
    create_res = auth_client.post('/api/employees', json=payload)
    emp_id = create_res.get_json()['employee']['id']

    update_payload = dict(payload)
    update_payload['full_name'] = 'Senior Test Engineer Updated'
    update_payload['salary'] = 98000

    update_res = auth_client.put(f'/api/employees/{emp_id}', json=update_payload)
    assert update_res.status_code == 200
    assert update_res.get_json()['employee']['full_name'] == 'Senior Test Engineer Updated'
    assert update_res.get_json()['employee']['salary'] == 98000.0

def test_employee_deletion(auth_client, app):
    payload = build_employee_payload(app, email='delete.me@veriq.test')
    create_res = auth_client.post('/api/employees', json=payload)
    emp_id = create_res.get_json()['employee']['id']

    del_res = auth_client.delete(f'/api/employees/{emp_id}')
    assert del_res.status_code == 200

    get_res = auth_client.get(f'/api/employees/{emp_id}')
    assert get_res.status_code == 404

def test_list_and_filter_employees(auth_client):
    response = auth_client.get('/api/employees?page=1&per_page=5')
    assert response.status_code == 200
    data = response.get_json()
    assert 'employees' in data
    assert 'total' in data
    assert 'page' in data

def test_csv_export(auth_client):
    response = auth_client.get('/api/employees/export')
    assert response.status_code == 200
    assert 'text/csv' in response.headers.get('Content-Type', '')
    assert 'Employee ID' in response.data.decode('utf-8')

def test_csv_import_with_validation(auth_client, app):
    csv_content = (
        "Full Name,Email,Phone,Department,Designation,Joining Date,Salary,Status\n"
        "CSV Ingested User,csv.user1@veriq.test,+1 (555) 321-7654,Engineering,Staff Engineer,2023-05-10,115000,Active\n"
        "Bad Email User,invalid-email,+1 (555) 321-7654,Engineering,Tester,2023-05-10,65000,Active\n"
    )
    data = {
        'file': (io.BytesIO(csv_content.encode('utf-8')), 'test_employees.csv')
    }
    response = auth_client.post(
        '/api/employees/import',
        data=data,
        content_type='multipart/form-data'
    )
    assert response.status_code == 200
    res_data = response.get_json()
    assert res_data['imported'] == 1
    assert len(res_data['errors']) == 1

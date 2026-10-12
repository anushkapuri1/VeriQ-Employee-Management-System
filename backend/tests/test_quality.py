from app.models.employee import Employee
from app.services.quality_service import calculate_quality_scores

def test_data_quality_scores_calculation(auth_client):
    response = auth_client.get('/api/quality/scores')
    assert response.status_code == 200
    data = response.get_json()
    assert 'overall' in data
    assert 'completeness' in data
    assert 'validity' in data
    assert 'uniqueness' in data
    assert 'consistency' in data
    assert 0 <= data['overall'] <= 100

def test_validation_lab_dry_run_endpoint(client):
    payload = {
        'field': 'all',
        'email': 'not-an-email',
        'phone': '123',
        'salary': -100,
        'joining_date': '2099-01-01',
        'full_name': 'A'
    }
    response = client.post('/api/validate/test', json=payload)
    assert response.status_code == 200
    data = response.get_json()
    assert 'results' in data
    assert data['summary']['failed'] > 0
    # Verify that errors prevented are tracked
    assert data['summary']['errors_prevented'] > 0

def test_tqm_pareto_distribution(auth_client):
    response = auth_client.get('/api/tqm/pareto')
    assert response.status_code == 200
    data = response.get_json()
    assert 'pareto' in data
    assert len(data['pareto']) > 0
    # Cumulative percentage of last element must be approximately 100%
    last_item = data['pareto'][-1]
    assert 95.0 <= last_item['cumulative_pct'] <= 100.0

def test_tqm_pdca_endpoint(auth_client):
    response = auth_client.get('/api/tqm/pdca')
    assert response.status_code == 200
    data = response.get_json()
    assert 'stages' in data
    stage_names = [s['stage'] for s in data['stages']]
    assert 'PLAN' in stage_names
    assert 'DO' in stage_names
    assert 'CHECK' in stage_names
    assert 'ACT' in stage_names

def test_quality_defects_lifecycle_and_filters(auth_client, app):
    from app import db
    from app.models.employee import Employee
    from app.models.department import Department
    from app.services.quality_service import run_quality_scan

    from datetime import date
    with app.app_context():
        dept = Department.query.first()
        # Create an employee with an intentional defect (short phone)
        defective_emp = Employee(
            employee_id='VRQ-TEST01',
            full_name='Test Defective Employee',
            email='test.defective@veriq.test',
            phone='12345',  # Invalid phone (only 5 digits)
            department_id=dept.id,
            designation='Quality Tester',
            joining_date=date(2023, 1, 15),
            salary=50000,
            status='Active'
        )
        db.session.add(defective_emp)
        db.session.commit()
        run_quality_scan()

    # 1. Fetch defects
    res = auth_client.get('/api/quality/issues')
    assert res.status_code == 200
    data = res.get_json()
    assert 'issues' in data
    assert 'counts' in data
    assert data['counts']['all'] > 0

    found_issue = next((i for i in data['issues'] if i['employee_id'] == 'VRQ-TEST01'), None)
    assert found_issue is not None
    assert found_issue['category'] == 'Invalid Phone'
    assert found_issue['status'] == 'Pending Review'

    issue_id = found_issue['id']

    # 2. Mark as Reviewed
    res_review = auth_client.put(f'/api/quality/issues/{issue_id}/resolve', json={'status': 'Reviewed'})
    assert res_review.status_code == 200
    assert res_review.get_json()['issue']['status'] == 'Reviewed'

    # Filter by Reviewed
    res_reviewed_list = auth_client.get('/api/quality/issues?status=Reviewed')
    assert any(i['id'] == issue_id for i in res_reviewed_list.get_json()['issues'])

    # 3. Mark as Resolved
    res_resolve = auth_client.put(f'/api/quality/issues/{issue_id}/resolve', json={'status': 'Resolved'})
    assert res_resolve.status_code == 200
    assert res_resolve.get_json()['issue']['status'] == 'Resolved'

    # Filter by Resolved
    res_resolved_list = auth_client.get('/api/quality/issues?status=Resolved')
    assert any(i['id'] == issue_id for i in res_resolved_list.get_json()['issues'])

    # Clean up test employee
    with app.app_context():
        emp = Employee.query.filter_by(employee_id='VRQ-TEST01').first()
        if emp:
            db.session.delete(emp)
            db.session.commit()
            run_quality_scan()


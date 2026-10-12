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

def test_tqm_pareto_distribution(auth_client, app):
    from app import db
    from app.models.employee import Employee
    from app.models.department import Department
    from app.models.data_quality import DataQualityIssue
    from datetime import date

    # 1. Test empty state behavior
    res_empty = auth_client.get('/api/tqm/pareto')
    assert res_empty.status_code == 200
    assert 'pareto' in res_empty.get_json()

    # 2. Insert sample defects into test DB
    with app.app_context():
        dept = Department.query.first()
        emp = Employee.query.first()
        if not emp:
            emp = Employee(
                employee_id='VRQ-P001',
                full_name='Pareto Test Employee',
                email='pareto.test@veriq.test',
                phone='9876543210',
                department_id=dept.id,
                designation='QA Analyst',
                joining_date=date(2023, 1, 1),
                salary=60000,
                status='Active'
            )
            db.session.add(emp)
            db.session.commit()

        emp_id = emp.id
        # Add defects with different frequencies
        for _ in range(5):
            db.session.add(DataQualityIssue(employee_id=emp_id, category='Missing Field', description='Missing', severity='High', status='Open'))
        for _ in range(3):
            db.session.add(DataQualityIssue(employee_id=emp_id, category='Invalid Phone', description='Phone', severity='Medium', status='Open'))
        for _ in range(2):
            db.session.add(DataQualityIssue(employee_id=emp_id, category='Invalid Email', description='Email', severity='High', status='Open'))
        db.session.commit()

    response = auth_client.get('/api/tqm/pareto')
    assert response.status_code == 200
    data = response.get_json()
    assert 'pareto' in data
    assert len(data['pareto']) == 3
    assert data['total_defects'] == 10

    # Sorted descending by frequency
    counts = [item['count'] for item in data['pareto']]
    assert counts == [5, 3, 2]

    # Cumulative percentage of last element must be 100.0%
    last_item = data['pareto'][-1]
    assert last_item['cumulative_pct'] == 100.0

    # Clean up test defects
    with app.app_context():
        DataQualityIssue.query.filter_by(employee_id=emp_id).delete()
        db.session.commit()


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

def test_tqm_overview_endpoint(auth_client):
    response = auth_client.get('/api/tqm/overview')
    assert response.status_code == 200
    data = response.get_json()
    assert 'overall' in data
    assert 'validation_pass_rate' in data
    assert 'open_defects' in data
    assert 'active_initiatives' in data

def test_tqm_fishbone_crud(auth_client):
    # 1. Fetch fishbone data
    res = auth_client.get('/api/tqm/fishbone')
    assert res.status_code == 200
    data = res.get_json()
    assert 'categories' in data

    # 2. Add cause
    add_payload = {
        'category': 'Process',
        'cause': 'Lack of double-entry validation on onboarding'
    }
    res_add = auth_client.post('/api/tqm/fishbone', json=add_payload)
    assert res_add.status_code == 201
    cause = res_add.get_json()['cause']
    cause_id = cause['id']
    assert cause['category'] == 'Process'

    # 3. Save conclusion
    res_conc = auth_client.post('/api/tqm/fishbone/conclusion', json={'conclusion': 'Process gap identified in manual data entry.'})
    assert res_conc.status_code == 200
    assert 'Process gap' in res_conc.get_json()['conclusion']

    # 4. Delete cause
    res_del = auth_client.delete(f'/api/tqm/fishbone/{cause_id}')
    assert res_del.status_code == 200

def test_tqm_initiatives_crud(auth_client):
    # 1. Fetch initiatives
    res = auth_client.get('/api/tqm/initiatives')
    assert res.status_code == 200
    data = res.get_json()
    assert 'initiatives' in data

    # 2. Create initiative
    payload = {
        'title': 'Automate Phone Format Linting',
        'problem_statement': 'Frequent invalid telephone records found',
        'root_cause': 'Lack of input mask on client form',
        'proposed_action': 'Implement international regex phone mask',
        'responsible_person': 'Dev Team',
        'target_date': '2026-11-01',
        'status': 'In Progress',
        'expected_outcome': 'Zero phone validation failures',
        'category': 'Technology',
        'pdca_phase': 'DO'
    }
    res_create = auth_client.post('/api/tqm/initiatives', json=payload)
    assert res_create.status_code == 201
    init_data = res_create.get_json()['initiative']
    init_id = init_data['id']
    assert init_data['title'] == 'Automate Phone Format Linting'

    # 3. Update initiative
    res_update = auth_client.put(f'/api/tqm/initiatives/{init_id}', json={'status': 'Completed', 'actual_outcome': 'Achieved 100% phone format compliance'})
    assert res_update.status_code == 200
    assert res_update.get_json()['initiative']['status'] == 'Completed'

    # 4. Delete initiative
    res_delete = auth_client.delete(f'/api/tqm/initiatives/{init_id}')
    assert res_delete.status_code == 200


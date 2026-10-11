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

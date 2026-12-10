from datetime import date
from decimal import Decimal
from app.models.base import db
from app.models.tqm import PdcaCycle, FishboneAnalysis, FishboneCause
from app.models.defect import DataDefect
from app.models.validation import ValidationRule

def test_pdca_cycle_persistence(client, company_admin):
    """Test PDCA cycle creation and persistence in PostgreSQL."""
    admin_user, company = company_admin
    client.post('/api/auth/login', json={'email': 'admin@acme.com', 'password': 'AdminPass123!'})

    payload = {
        'title': 'Reduce Email Syntax Errors',
        'problem_statement': '15% of imported employee emails fail syntax check.',
        'plan_details': 'Introduce client-side RFC regex validation.',
        'baseline_metric': 85.0,
        'target_metric': 99.5,
        'start_date': '2026-11-01',
        'due_date': '2026-12-01'
    }
    res = client.post('/api/tqm/pdca', json=payload)
    assert res.status_code == 201

    cycle = PdcaCycle.query.filter_by(company_id=company.id).first()
    assert cycle is not None
    assert cycle.title == 'Reduce Email Syntax Errors'
    assert float(cycle.baseline_metric) == 85.0

def test_pareto_actual_defect_analysis(client, company_admin):
    """Test Pareto 80/20 distribution calculated from actual PostgreSQL defects."""
    _, company = company_admin
    client.post('/api/auth/login', json={'email': 'admin@acme.com', 'password': 'AdminPass123!'})

    rule1 = ValidationRule.query.filter_by(rule_code='REQ_FIELDS').first()
    rule2 = ValidationRule.query.filter_by(rule_code='EMAIL_SYNTAX').first()

    # Create 4 Completeness defects and 1 Syntax defect
    for i in range(4):
        db.session.add(DataDefect(
            company_id=company.id,
            rule_id=rule1.id,
            defect_category="Completeness",
            severity="critical"
        ))
    db.session.add(DataDefect(
        company_id=company.id,
        rule_id=rule2.id,
        defect_category="Syntax",
        severity="high"
    ))
    db.session.commit()

    res = client.get('/api/tqm/pareto')
    assert res.status_code == 200
    data = res.get_json()
    assert data['total_defects'] == 5
    categories = data['categories']
    assert len(categories) == 2
    # Completeness should be first (4/5 = 80%)
    assert categories[0]['category'] == 'Completeness'
    assert categories[0]['count'] == 4
    assert categories[0]['percentage'] == 80.0
    assert categories[0]['cumulative_percentage'] == 80.0
    # Syntax is second (1/5 = 20%, cumulative 100%)
    assert categories[1]['category'] == 'Syntax'
    assert categories[1]['count'] == 1
    assert categories[1]['percentage'] == 20.0
    assert categories[1]['cumulative_percentage'] == 100.0

from app.models.base import db
from app.models.audit import AuditEvent
from app.services.audit_service import AuditService

def test_audit_logging_and_sensitive_redaction(client, company_admin):
    """Verify that audit service redacts passwords/tokens and persists events in PostgreSQL."""
    admin_user, company = company_admin

    event = AuditService.log_event(
        action="TEST_SECURE_ACTION",
        actor=admin_user,
        company_id=company.id,
        entity_type="user",
        entity_id=admin_user.id,
        details={
            'username': admin_user.email,
            'password': 'RawPassword123!',
            'secret_token': 'secret123',
            'allowed_info': 'valid_data'
        }
    )
    assert event is not None
    assert event.id is not None

    logged = AuditEvent.query.get(event.id)
    assert logged.details_json['password'] == '[REDACTED]'
    assert logged.details_json['secret_token'] == '[REDACTED]'
    assert logged.details_json['allowed_info'] == 'valid_data'

def test_audit_health_endpoint(client, company_admin):
    """Test /api/audit/health endpoint returns truthful health statistics."""
    client.post('/api/auth/login', json={'email': 'admin@acme.com', 'password': 'AdminPass123!'})
    res = client.get('/api/audit/health')
    assert res.status_code == 200
    data = res.get_json()
    assert data['database_logging'] == 'active'
    assert data['status'] in ['Healthy', 'Degraded']
    assert 'total_events_logged' in data

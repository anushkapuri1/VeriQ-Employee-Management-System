def test_unauthorized_access_protected_endpoint(client):
    response = client.get('/api/auth/me')
    # Unauthenticated access must be rejected with 401
    assert response.status_code in (401, 302, 403)

def test_login_missing_credentials(client):
    response = client.post('/api/auth/login', json={
        'email': 'admin@veriq.test'
    })
    assert response.status_code == 400
    assert 'error' in response.get_json()

def test_login_invalid_password(client):
    response = client.post('/api/auth/login', json={
        'email': 'admin@veriq.test',
        'password': 'IncorrectPassword'
    })
    assert response.status_code == 401
    assert 'error' in response.get_json()

def test_login_success(client):
    response = client.post('/api/auth/login', json={
        'email': 'admin@veriq.test',
        'password': 'Admin@123'
    })
    assert response.status_code == 200
    data = response.get_json()
    assert 'user' in data
    assert data['user']['email'] == 'admin@veriq.test'
    # Clean up session so subsequent tests are clean
    client.post('/api/auth/logout')

def test_authenticated_me_endpoint(auth_client):
    response = auth_client.get('/api/auth/me')
    assert response.status_code == 200
    data = response.get_json()
    assert data['user']['email'] == 'admin@veriq.test'

def test_logout_endpoint(auth_client):
    response = auth_client.post('/api/auth/logout')
    assert response.status_code == 200
    assert 'message' in response.get_json()

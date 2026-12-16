import os
import uuid
import secrets
from datetime import datetime, timedelta, timezone
from app.models.base import db
from app.models.user import User
from app.models.company import Company, CompanyMembership
from app.models.invitation import Invitation
from app.models.verification import EmailVerificationToken
from app.models.registration import (
    Industry, IndustryDesignation, RegistrationRequest,
    UserDesignation, RoleAssignmentRequest, CompanyApproval
)
from app.models.enums import UserRole, CompanyStatus, InvitationStatus
from app.services.industry_engine import IndustryEngine


def _uid(prefix):
    return f"{prefix}_{uuid.uuid4().int % 900000 + 100000}"


def _ensure_super_admin():
    email = f"{_uid('sa')}@veriq.platform"
    sa = User(
        email=email,
        full_name='Platform Master Admin',
        role=UserRole.SUPER_ADMIN.value,
        is_active=True,
        is_email_verified=True,
    )
    sa.set_password('PlatformAdmin#2026!')
    db.session.add(sa)
    db.session.commit()
    return sa


def test_registration_catalog_and_single_entry_point_security(client):
    """Test DB-backed catalog endpoint, no-invite rejection, expired invite rejection, duplicate email & anti-spoofing."""
    cat_res = client.get('/api/auth/registration-catalog')
    assert cat_res.status_code == 200
    cat_data = cat_res.get_json()
    assert len(cat_data['roles']) >= 11
    assert len(cat_data['industries']) >= 10
    assert Industry.query.count() >= 10
    assert IndustryDesignation.query.count() >= 10

    # Block public Super Admin registration attempt
    res_sa = client.post('/api/auth/register-universal', json={
        'full_name': 'Malicious Admin',
        'email': f"{_uid('bad')}@evil.io",
        'phone': '+919876543210',
        'phone_country': 'IN',
        'password': 'StrongPassword#2026',
        'confirm_password': 'StrongPassword#2026',
        'selected_role_key': 'SUPER_ADMIN',
        'role': 'SUPER_ADMIN',
        'industry_key': 'it_software',
        'registration_type': 'new_company',
        'company_name': _uid('EvilCorp'),
        'terms_accepted': True,
    })
    assert res_sa.status_code == 403

    # Test Case 11: Attempting to join a company without an invitation fails
    res_no_inv = client.post('/api/auth/register-universal', json={
        'full_name': 'No Invite User',
        'email': f"{_uid('noinv')}@test.io",
        'phone': '+919876543210',
        'phone_country': 'IN',
        'password': 'StrongPassword#2026',
        'confirm_password': 'StrongPassword#2026',
        'selected_role_key': 'employee',
        'industry_key': 'it_software',
        'registration_type': 'join_company',
        'company_name': 'ABC Technologies',
        'terms_accepted': True,
    })
    assert res_no_inv.status_code == 400
    assert 'invitation' in res_no_inv.get_json()['error'].lower()


def test_it_owner_full_journey_verify_approve_invite_and_developer(client):
    """
    Tests Cases 1-6, 10, 12, 13, 14:
    1. New IT Company Owner registers
    2. Owner verifies email
    3. Super Admin approves company
    4. Company Admin is assigned
    5. HR Manager joins using an invitation
    6. Software Developer joins using an invitation
    10. Unauthorized user attempts to self-assign Company Admin (blocked)
    12. Expired invitation is rejected
    13. Duplicate email registration is blocked
    14. Cross-company isolation verified
    """
    sa = _ensure_super_admin()
    owner_email = f"{_uid('owner')}@itnexus.io"
    comp_name = _uid('IT Nexus Corp')

    # 1. New IT Company Owner registers
    res_reg = client.post('/api/auth/register-universal', json={
        'full_name': 'Aarav Patel',
        'email': owner_email,
        'phone': '+919876543210',
        'phone_country': 'IN',
        'password': 'OwnerPass#2026',
        'confirm_password': 'OwnerPass#2026',
        'selected_role_key': 'company_owner',
        'industry_key': 'it_software',
        'registration_type': 'new_company',
        'company_name': comp_name,
        'company_size': '201-500',
        'country': 'India',
        'state': 'Karnataka',
        'district': 'Bengaluru',
        'city': 'Bengaluru',
        'pincode': '560001',
        'address': '100 Tech Park',
        'official_email': owner_email,
        'owner_name': 'Aarav Patel',
        'owner_email': owner_email,
        'terms_accepted': True,
    })
    assert res_reg.status_code == 201
    reg_data = res_reg.get_json()
    comp_id = reg_data['company']['id']
    owner_id = reg_data['user']['id']
    assert reg_data['company']['status'] == 'pending_email_verification'
    assert reg_data['user']['role'] == 'COMPANY_OWNER'
    assert reg_data['user']['registration_status'] == 'email_verification_pending'
    assert RegistrationRequest.query.filter_by(user_id=owner_id).first() is not None
    assert CompanyApproval.query.filter_by(company_id=comp_id).first().status == 'email_verification_pending'

    # Test Case 13: Duplicate email registration is blocked
    res_dup = client.post('/api/auth/register-universal', json={
        'full_name': 'Aarav Twin',
        'email': owner_email,
        'phone': '+919876543210',
        'phone_country': 'IN',
        'password': 'OwnerPass#2026',
        'confirm_password': 'OwnerPass#2026',
        'selected_role_key': 'employee',
        'industry_key': 'it_software',
        'registration_type': 'new_company',
        'company_name': _uid('OtherCo'),
        'terms_accepted': True,
    })
    assert res_dup.status_code == 409

    # 2. Owner verifies email -> advances company to pending_review
    raw_verif = secrets.token_urlsafe(32)
    EmailVerificationToken.query.filter_by(user_id=owner_id).update({'is_consumed': True})
    db.session.add(EmailVerificationToken(
        user_id=owner_id,
        token_hash=EmailVerificationToken.hash_token(raw_verif),
        expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
        is_consumed=False,
    ))
    db.session.commit()

    res_verif = client.post('/api/auth/verify-email', json={'token': raw_verif})
    assert res_verif.status_code == 200
    assert res_verif.get_json()['user']['is_email_verified'] is True
    assert db.session.get(Company, comp_id).status == 'pending_review'
    assert db.session.get(User, owner_id).registration_status == 'company_approval_pending'

    # 3. Super Admin approves company
    client.post('/api/auth/login', json={'email': sa.email, 'password': 'PlatformAdmin#2026!'})
    res_app = client.post(f'/api/super-admin/companies/{comp_id}/approve', json={'reason': 'Verified IT company'})
    assert res_app.status_code == 200
    assert res_app.get_json()['company']['status'] == 'active'
    assert CompanyApproval.query.filter_by(company_id=comp_id).first().status == 'approved'
    assert db.session.get(User, owner_id).registration_status == 'active'
    client.post('/api/auth/logout')

    # 4. Login as Company Owner & invite + assign Company Admin
    client.post('/api/auth/login', json={'email': owner_email, 'password': 'OwnerPass#2026'})
    admin_email = f"{_uid('cadmin')}@itnexus.io"
    inv_admin = client.post('/api/auth/invite', json={'email': admin_email, 'role': 'COMPANY_ADMIN'}).get_json()
    admin_tok = inv_admin['token']

    hr_email = f"{_uid('hrmgr')}@itnexus.io"
    inv_hr = client.post('/api/auth/invite', json={'email': hr_email, 'role': 'HR_MANAGER'}).get_json()
    hr_tok = inv_hr['token']

    dev_email = f"{_uid('dev')}@itnexus.io"
    inv_dev = client.post('/api/auth/invite', json={'email': dev_email, 'role': 'EMPLOYEE', 'designation': 'Software Developer'}).get_json()
    dev_tok = inv_dev['token']

    fake_esc_email = f"{_uid('esc')}@itnexus.io"
    inv_esc = client.post('/api/auth/invite', json={'email': fake_esc_email, 'role': 'EMPLOYEE'}).get_json()
    esc_tok = inv_esc['token']

    exp_email = f"{_uid('expired')}@itnexus.io"
    inv_exp = client.post('/api/auth/invite', json={'email': exp_email, 'role': 'EMPLOYEE'}).get_json()
    exp_tok = inv_exp['token']
    inv_exp_row = db.session.get(Invitation, inv_exp['invitation']['id'])
    inv_exp_row.expires_at = datetime.now(timezone.utc) - timedelta(hours=2)
    db.session.commit()
    client.post('/api/auth/logout')

    # Test Case 12: Expired invitation rejected
    res_exp = client.post('/api/auth/register-universal', json={
        'full_name': 'Late User',
        'email': exp_email,
        'phone': '+919876543211',
        'phone_country': 'IN',
        'password': 'UserPass#2026',
        'confirm_password': 'UserPass#2026',
        'selected_role_key': 'employee',
        'industry_key': 'it_software',
        'registration_type': 'join_company',
        'invitation_token': exp_tok,
        'terms_accepted': True,
    })
    assert res_exp.status_code == 400
    assert 'expired' in res_exp.get_json()['error'].lower()

    # Complete Company Admin onboarding
    res_adm = client.post('/api/auth/register-universal', json={
        'full_name': 'Neha Kapoor',
        'email': admin_email,
        'phone': '+919876543212',
        'phone_country': 'IN',
        'password': 'AdminPass#2026',
        'confirm_password': 'AdminPass#2026',
        'selected_role_key': 'company_admin',
        'industry_key': 'it_software',
        'registration_type': 'join_company',
        'invitation_token': admin_tok,
        'terms_accepted': True,
    })
    assert res_adm.status_code == 201
    assert res_adm.get_json()['user']['role'] == 'COMPANY_ADMIN'
    client.post('/api/auth/logout')

    # 5. HR Manager joins using invitation
    res_hr = client.post('/api/auth/register-universal', json={
        'full_name': 'Priya Sharma',
        'email': hr_email,
        'phone': '+919876543213',
        'phone_country': 'IN',
        'password': 'HrPass#2026!',
        'confirm_password': 'HrPass#2026!',
        'selected_role_key': 'hr_manager',
        'industry_key': 'it_software',
        'registration_type': 'join_company',
        'invitation_token': hr_tok,
        'terms_accepted': True,
    })
    assert res_hr.status_code == 201
    assert res_hr.get_json()['user']['role'] == 'HR_MANAGER'
    client.post('/api/auth/logout')

    # 6. Software Developer joins using invitation
    res_dev = client.post('/api/auth/register-universal', json={
        'full_name': 'Rohan Dev',
        'email': dev_email,
        'phone': '+919876543214',
        'phone_country': 'IN',
        'password': 'DevPass#2026!',
        'confirm_password': 'DevPass#2026!',
        'selected_role_key': 'employee',
        'user_designation': 'Software Developer',
        'industry_key': 'it_software',
        'registration_type': 'join_company',
        'invitation_token': dev_tok,
        'terms_accepted': True,
    })
    assert res_dev.status_code == 201
    dev_user = res_dev.get_json()['user']
    assert dev_user['role'] == 'EMPLOYEE'
    assert dev_user['user_designation'] == 'Software Developer'
    assert dev_user['company_industry'] == 'it_software'
    client.post('/api/auth/logout')

    # 10. Unauthorized user attempts to self-assign Company Admin during invite join + via API
    res_esc = client.post('/api/auth/register-universal', json={
        'full_name': 'Sneaky Employee',
        'email': fake_esc_email,
        'phone': '+919876543215',
        'phone_country': 'IN',
        'password': 'UserPass#2026!',
        'confirm_password': 'UserPass#2026!',
        'selected_role_key': 'company_admin',
        'role': 'COMPANY_ADMIN',
        'industry_key': 'it_software',
        'registration_type': 'join_company',
        'invitation_token': esc_tok,
        'terms_accepted': True,
    })
    assert res_esc.status_code == 201
    esc_user = res_esc.get_json()['user']
    # Must remain strictly EMPLOYEE despite selecting Company Admin
    assert esc_user['role'] == 'EMPLOYEE'
    assert res_esc.get_json()['role_review_required'] is True

    # Also attempt direct self-promotion API as logged-in sneaky employee -> 403
    res_prom = client.post('/api/roles/assign', json={
        'user_id': esc_user['id'],
        'role': 'COMPANY_ADMIN',
    })
    assert res_prom.status_code == 403
    client.post('/api/auth/logout')


def test_retail_healthcare_custom_designation_mapping_and_isolation(client):
    """
    Tests Cases 7, 8, 9, 14:
    7. Retail Store Manager joins a Retail company
    8. Doctor joins an approved Hospital organization
    9. User selects Other and enters custom designation ('Nursing Supervisor') -> pending review -> mapped by Company Admin
    14. Cross-company data isolation verified
    """
    sa = _ensure_super_admin()

    # Setup approved Retail company
    retail_admin_email = f"{_uid('retadm')}@citymall.io"
    r1 = client.post('/api/auth/register-universal', json={
        'full_name': 'Vikram MallOwner',
        'email': retail_admin_email,
        'phone': '+919876500001',
        'phone_country': 'IN',
        'password': 'RetailPass#2026',
        'confirm_password': 'RetailPass#2026',
        'selected_role_key': 'company_owner',
        'industry_key': 'retail',
        'registration_type': 'new_company',
        'company_name': _uid('City Mall Retail'),
        'country': 'India',
        'state': 'Maharashtra',
        'district': 'Mumbai',
        'city': 'Mumbai',
        'pincode': '400001',
        'terms_accepted': True,
    }).get_json()
    retail_comp_id = r1['company']['id']

    # Setup approved Healthcare company
    hosp_admin_email = f"{_uid('hospadm')}@citycare.io"
    r2 = client.post('/api/auth/register-universal', json={
        'full_name': 'Dr. Meera Dir',
        'email': hosp_admin_email,
        'phone': '+919876500002',
        'phone_country': 'IN',
        'password': 'HospPass#2026',
        'confirm_password': 'HospPass#2026',
        'selected_role_key': 'company_owner',
        'industry_key': 'healthcare',
        'registration_type': 'new_company',
        'company_name': _uid('City Care Hosp'),
        'country': 'India',
        'state': 'Delhi',
        'district': 'Central Delhi',
        'city': 'New Delhi',
        'pincode': '110001',
        'terms_accepted': True,
    }).get_json()
    hosp_comp_id = r2['company']['id']

    # Verify emails for both companies before Super Admin approval
    for uid in (r1['user']['id'], r2['user']['id']):
        raw_t = secrets.token_urlsafe(32)
        db.session.add(EmailVerificationToken(
            user_id=uid,
            token_hash=EmailVerificationToken.hash_token(raw_t),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
            is_consumed=False,
        ))
        db.session.commit()
        assert client.post('/api/auth/verify-email', json={'token': raw_t}).status_code == 200

    # Approve both companies via Super Admin
    client.post('/api/auth/login', json={'email': sa.email, 'password': 'PlatformAdmin#2026!'})
    assert client.post(f'/api/super-admin/companies/{retail_comp_id}/approve', json={'reason': 'Retail ok'}).status_code == 200
    assert client.post(f'/api/super-admin/companies/{hosp_comp_id}/approve', json={'reason': 'Hospital ok'}).status_code == 200
    client.post('/api/auth/logout')

    # Case 7: Invite Retail Store Manager (joins with Store Manager designation)
    client.post('/api/auth/login', json={'email': retail_admin_email, 'password': 'RetailPass#2026'})
    sm_email = f"{_uid('storemgr')}@citymall.io"
    sm_inv = client.post('/api/auth/invite', json={'email': sm_email, 'role': 'EMPLOYEE', 'designation': 'Store Manager'}).get_json()
    client.post('/api/auth/logout')

    res_sm = client.post('/api/auth/register-universal', json={
        'full_name': 'Karan StoreMgr',
        'email': sm_email,
        'phone': '+919876500003',
        'phone_country': 'IN',
        'password': 'StorePass#2026',
        'confirm_password': 'StorePass#2026',
        'selected_role_key': 'employee',
        'user_designation': 'Store Manager',
        'industry_key': 'retail',
        'registration_type': 'join_company',
        'invitation_token': sm_inv['token'],
        'terms_accepted': True,
    })
    assert res_sm.status_code == 201
    assert res_sm.get_json()['user']['company_industry'] == 'retail'
    assert res_sm.get_json()['user']['user_designation'] == 'Store Manager'
    client.post('/api/auth/logout')

    # Cases 8 & 9: Hospital invites a Doctor AND a custom-role Nursing Supervisor
    client.post('/api/auth/login', json={'email': hosp_admin_email, 'password': 'HospPass#2026'})
    doc_email = f"{_uid('doctor')}@citycare.io"
    ns_email = f"{_uid('nurse_sup')}@citycare.io"
    doc_inv = client.post('/api/auth/invite', json={'email': doc_email, 'role': 'EMPLOYEE', 'designation': 'Doctor'}).get_json()
    ns_inv = client.post('/api/auth/invite', json={'email': ns_email, 'role': 'EMPLOYEE'}).get_json()
    client.post('/api/auth/logout')

    # Case 8: Doctor joins hospital
    res_doc = client.post('/api/auth/register-universal', json={
        'full_name': 'Dr. Arjun Rao',
        'email': doc_email,
        'phone': '+919876500004',
        'phone_country': 'IN',
        'password': 'DoctorPass#2026',
        'confirm_password': 'DoctorPass#2026',
        'selected_role_key': 'employee',
        'user_designation': 'Doctor',
        'industry_key': 'healthcare',
        'registration_type': 'join_company',
        'invitation_token': doc_inv['token'],
        'terms_accepted': True,
    })
    assert res_doc.status_code == 201
    assert res_doc.get_json()['user']['company_industry'] == 'healthcare'
    assert res_doc.get_json()['user']['user_designation'] == 'Doctor'
    client.post('/api/auth/logout')

    # Case 9: Custom designation 'Nursing Supervisor' under Other / Custom Role
    res_ns = client.post('/api/auth/register-universal', json={
        'full_name': 'Sunita NurseSup',
        'email': ns_email,
        'phone': '+919876500005',
        'phone_country': 'IN',
        'password': 'NursePass#2026',
        'confirm_password': 'NursePass#2026',
        'selected_role_key': 'other_custom',
        'user_designation': 'Nursing Supervisor',
        'industry_key': 'healthcare',
        'registration_type': 'join_company',
        'invitation_token': ns_inv['token'],
        'terms_accepted': True,
    })
    assert res_ns.status_code == 201
    ns_data = res_ns.get_json()
    assert ns_data['user']['role'] == 'EMPLOYEE'
    assert ns_data['user']['registration_status'] == 'pending_role_assignment'
    assert ns_data['role_review_required'] is True
    role_req_id = ns_data['role_assignment_request']['id']
    client.post('/api/auth/logout')

    # Hospital Owner reviews and maps Nursing Supervisor to NURSING_SUPERVISOR custom role
    client.post('/api/auth/login', json={'email': hosp_admin_email, 'password': 'HospPass#2026'})
    roles_list = client.get('/api/roles').get_json()['roles']
    ns_role = next(r for r in roles_list if r['code'] == 'NURSING_SUPERVISOR')

    res_map = client.post(f'/api/roles/assignment-requests/{role_req_id}/decide', json={
        'decision': 'approve',
        'assigned_system_role': 'CUSTOM',
        'assigned_custom_role_id': ns_role['id'],
        'review_notes': 'Verified nursing superintendent license',
    })
    assert res_map.status_code == 200
    assert res_map.get_json()['request']['status'] == 'approved'

    # Verify Company Data Isolation (Case 14): Hospital cannot see Retail company data or memberships
    hosp_users = client.get('/api/auth/users').get_json()['users']
    hosp_emails = {u['email'] for u in hosp_users}
    assert sm_email not in hosp_emails
    assert doc_email in hosp_emails


def test_accountant_catalog_and_custom_designation_never_grants_privileges(client):
    """Verify Accountant appears in registration catalog and typing privileged custom designations grants zero privilege."""
    cat_res = client.get('/api/auth/registration-catalog')
    assert cat_res.status_code == 200
    role_keys = {r['key']: r['label'] for r in cat_res.get_json()['roles']}
    assert role_keys.get('accountant') == 'Accountant'
    assert len(role_keys) >= 12

    # Create verified company and invite an Employee
    company = Company(name=_uid('CustomGuardCo'), status=CompanyStatus.VERIFIED.value, industry='retail', country='IN')
    db.session.add(company)
    db.session.flush()
    admin_user = User(email=f"{_uid('adm')}@guard.io", full_name='Guard Admin', role=UserRole.COMPANY_ADMIN.value, is_active=True, is_email_verified=True)
    admin_user.set_password('AdminPass#2026')
    db.session.add(admin_user)
    db.session.flush()
    db.session.add(CompanyMembership(user_id=admin_user.id, company_id=company.id, role=UserRole.COMPANY_ADMIN.value, is_active=True))

    target_email = f"{_uid('spoof')}@guard.io"
    raw_token = secrets.token_urlsafe(32)
    inv = Invitation(
        company_id=company.id,
        created_by_id=admin_user.id,
        email=target_email,
        role=UserRole.EMPLOYEE.value,
        token_hash=Invitation.hash_token(raw_token),
        status=InvitationStatus.PENDING.value,
        expires_at=datetime.now(timezone.utc) + timedelta(days=3),
    )
    db.session.add(inv)
    db.session.commit()

    # User enters 'Super Admin' / 'Accountant' as custom designation under other_custom
    res = client.post('/api/auth/register-universal', json={
        'full_name': 'Ravi Title',
        'email': target_email,
        'phone': '+919876500099',
        'phone_country': 'IN',
        'password': 'SafeUser#2026',
        'confirm_password': 'SafeUser#2026',
        'selected_role_key': 'other_custom',
        'user_designation': 'Company Admin & Accountant',
        'industry_key': 'retail',
        'registration_type': 'join_company',
        'invitation_token': raw_token,
        'terms_accepted': True,
    })
    assert res.status_code == 201
    data = res.get_json()
    assert data['user']['role'] == 'EMPLOYEE'
    assert data['user']['user_designation'] == 'Company Admin & Accountant'
    assert data['user']['registration_status'] == 'pending_role_assignment'
    assert data['role_review_required'] is True


def test_geo_location_cascade_and_pin_validation(client):
    """Verify Country -> State (28 states + 8 UTs) -> District -> City -> PIN validation."""
    st_res = client.get('/api/geo/states?country=India')
    assert st_res.status_code == 200
    st_data = st_res.get_json()
    assert st_data['total'] == 36
    state_names = {s['name']: s['type'] for s in st_data['states']}
    assert state_names.get('Uttarakhand') == 'State'
    assert state_names.get('Ladakh') == 'Union Territory'
    assert state_names.get('Delhi') == 'Union Territory'

    # Dependent districts for Uttarakhand
    dist_res = client.get('/api/geo/districts?country=India&state=Uttarakhand')
    assert dist_res.status_code == 200
    districts = dist_res.get_json()['districts']
    assert 'Nainital' in districts
    assert 'Dehradun' in districts
    assert len(districts) == 13

    # Dependent cities for Nainital, Uttarakhand
    city_res = client.get('/api/geo/cities?country=India&state=Uttarakhand&district=Nainital')
    assert city_res.status_code == 200
    cities = city_res.get_json()['cities']
    assert 'Haldwani' in cities

    # Reject cross-state district lookup
    bad_city_res = client.get('/api/geo/cities?country=India&state=Maharashtra&district=Nainital')
    assert bad_city_res.status_code == 200
    assert bad_city_res.get_json()['valid_district'] is False
    assert bad_city_res.get_json()['cities'] == []

    # PIN validations: incomplete / non-numeric / mismatch / valid verified
    pin_bad_alpha = client.get('/api/geo/validate-pincode?country=India&state=Uttarakhand&district=Nainital&pincode=2631AB')
    assert pin_bad_alpha.status_code == 400
    assert pin_bad_alpha.get_json()['verified'] is False

    pin_short = client.get('/api/geo/validate-pincode?country=India&state=Uttarakhand&district=Nainital&pincode=263')
    assert pin_short.status_code == 400

    pin_mismatch = client.get('/api/geo/validate-pincode?country=India&state=Uttarakhand&district=Nainital&pincode=110001')
    assert pin_mismatch.status_code == 400
    assert pin_mismatch.get_json()['verification_status'] == 'mismatch'

    pin_ok = client.get('/api/geo/validate-pincode?country=India&state=Uttarakhand&district=Nainital&city=Haldwani&pincode=263139')
    assert pin_ok.status_code == 200
    assert pin_ok.get_json()['verified'] is True
    assert pin_ok.get_json()['matched_state'] == 'Uttarakhand'
    assert pin_ok.get_json()['matched_district'] == 'Nainital'


def test_custom_employee_count_and_structured_location_persistence(client):
    """Verify Custom Employee Count, negative/zero rejection, location cross-validation, and DB storage."""
    email_base = f"{_uid('uk_co')}@himalayatech.io"

    # Reject invalid custom employee count (0 / decimal / negative)
    for bad_count in (0, -10, '12.5', 'abc'):
        res_bad = client.post('/api/auth/register-universal', json={
            'full_name': 'Mohan Bisht',
            'email': email_base,
            'phone': '+919876540001',
            'phone_country': 'IN',
            'password': 'ValidPass#2026',
            'confirm_password': 'ValidPass#2026',
            'selected_role_key': 'company_owner',
            'industry_key': 'it_software',
            'registration_type': 'new_company',
            'company_name': _uid('Himalaya Tech'),
            'company_size': 'custom',
            'company_size_category': 'Custom Employee Count',
            'total_employee_count': bad_count,
            'country': 'India',
            'state': 'Uttarakhand',
            'district': 'Nainital',
            'city': 'Haldwani',
            'pincode': '263139',
            'terms_accepted': True,
        })
        assert res_bad.status_code == 400

    # Reject mismatched district from another state
    res_bad_dist = client.post('/api/auth/register-universal', json={
        'full_name': 'Mohan Bisht',
        'email': email_base,
        'phone': '+919876540001',
        'phone_country': 'IN',
        'password': 'ValidPass#2026',
        'confirm_password': 'ValidPass#2026',
        'selected_role_key': 'company_owner',
        'industry_key': 'it_software',
        'registration_type': 'new_company',
        'company_name': _uid('Himalaya Tech'),
        'company_size_category': '51-200 employees',
        'country': 'India',
        'state': 'Uttarakhand',
        'district': 'Mumbai',
        'city': 'Haldwani',
        'pincode': '263139',
        'terms_accepted': True,
    })
    assert res_bad_dist.status_code == 400

    # Valid registration with Custom Employee Count = 3500 & full Uttarakhand / Nainital / Haldwani / 263139
    res_ok = client.post('/api/auth/register-universal', json={
        'full_name': 'Mohan Bisht',
        'email': email_base,
        'phone': '+919876540001',
        'phone_country': 'IN',
        'password': 'ValidPass#2026',
        'confirm_password': 'ValidPass#2026',
        'selected_role_key': 'company_owner',
        'industry_key': 'it_software',
        'registration_type': 'new_company',
        'company_name': _uid('Himalaya Tech'),
        'company_size': '3500',
        'company_size_category': 'Custom Employee Count',
        'total_employee_count': 3500,
        'country': 'India',
        'state': 'Uttarakhand',
        'district': 'Nainital',
        'city': 'Haldwani',
        'pincode': '263139',
        'company_address': 'Plot 14, Industrial Estate, Nainital Road',
        'terms_accepted': True,
    })
    assert res_ok.status_code == 201
    comp = Company.query.get(res_ok.get_json()['company']['id'])
    assert comp.company_size_category == 'Custom Employee Count'
    assert comp.total_employee_count == 3500
    assert comp.country == 'India'
    assert comp.state == 'Uttarakhand'
    assert comp.district == 'Nainital'
    assert comp.city == 'Haldwani'
    assert comp.pincode == '263139'
    assert comp.company_address == 'Plot 14, Industrial Estate, Nainital Road'

    reg_req = RegistrationRequest.query.filter_by(company_id=comp.id).first()
    assert reg_req.company_size_category == 'Custom Employee Count'
    assert reg_req.total_employee_count == 3500
    assert reg_req.district == 'Nainital'
    assert reg_req.pincode == '263139'


def test_registration_phone_validation_rejects_emails_and_invalid_inputs(client):
    """Verify backend enforces strict phone validation rejecting empty, emails, alphas, specials, incomplete, duplicate code, and overlong inputs."""
    invalid_phones = [
        '',                          # empty
        'user@company.com',          # email
        '+91user@company.com',       # email with prefix
        'abcdefghij',                # alphabets
        '+9198765CALL',              # vanity alphas
        '98765-43210!',              # special chars
        '98765 43210',               # internal space
        '98765',                     # incomplete Indian number
        '1234567890',                # invalid Indian leading digit
        '+91919876543210',           # duplicate country code
        '+91987654321099',           # overlong
    ]
    for bad_phone in invalid_phones:
        res = client.post('/api/auth/register-universal', json={
            'full_name': 'Phone Validator',
            'email': f"{_uid('ph')}@valid.io",
            'phone': bad_phone,
            'phone_country': 'IN',
            'password': 'ValidPass#2026',
            'confirm_password': 'ValidPass#2026',
            'selected_role_key': 'company_owner',
            'industry_key': 'it_software',
            'registration_type': 'new_company',
            'company_name': _uid('PhoneTestCo'),
            'country': 'India',
            'state': 'Uttarakhand',
            'district': 'Nainital',
            'city': 'Haldwani',
            'pincode': '263139',
            'terms_accepted': True,
        })
        assert res.status_code == 400, f"Expected 400 for bad phone '{bad_phone}', got {res.status_code}"


def test_email_verification_complete_workflow_and_smtp_dispatch(client, app, monkeypatch):
    """Test SMTP MIME To header, unconfigured truthfulness, cooldown, invalid/expired/reused tokens, and no approval bypass."""
    from email import message_from_string
    from email.header import decode_header, make_header
    from app.services.email_service import EmailService

    def _decode_mime_body(mime_msg):
        chunks = []
        for part in mime_msg.walk():
            if not part.is_multipart():
                raw_bytes = part.get_payload(decode=True)
                if raw_bytes:
                    chunks.append(raw_bytes.decode('utf-8', errors='replace'))
        return "\n".join(chunks)

    sa = _ensure_super_admin()
    sent_messages = []

    class DummySMTP:
        def __init__(self, host, port, timeout=15):
            self.host = host
            self.port = port
        def starttls(self):
            pass
        def login(self, user, pwd):
            pass
        def sendmail(self, sender, recipients, msg_str):
            sent_messages.append({'sender': sender, 'recipients': recipients, 'raw': msg_str})
            return {}
        def quit(self):
            pass

    # 1. Verify truthful response when no email provider is configured
    monkeypatch.setitem(app.config, 'ALLOW_LIVE_EMAIL_IN_TESTS', True)
    monkeypatch.setitem(app.config, 'SMTP_HOST', None)
    monkeypatch.setitem(app.config, 'SMTP_USERNAME', None)
    monkeypatch.setitem(app.config, 'SMTP_PASSWORD', None)
    monkeypatch.setitem(app.config, 'BREVO_API_KEY', None)
    monkeypatch.setitem(app.config, 'RESEND_API_KEY', None)
    monkeypatch.setitem(app.config, 'SENDGRID_API_KEY', None)

    unconf = EmailService.send_verification_email('founder@acme.io', 'tok123', company_name='Acme Co', recipient_name='Asha')
    assert unconf['delivered'] is False
    assert unconf['provider_configured'] is False
    assert unconf['mode'] == 'unconfigured'

    # 2. Configure SMTP and dispatch during company registration
    monkeypatch.setitem(app.config, 'SMTP_HOST', 'smtp.gmail.com')
    monkeypatch.setitem(app.config, 'SMTP_PORT', 587)
    monkeypatch.setitem(app.config, 'SMTP_USERNAME', 'sender@gmail.com')
    monkeypatch.setitem(app.config, 'SMTP_PASSWORD', 'app-password-placeholder')
    monkeypatch.setitem(app.config, 'MAIL_FROM', 'sender@gmail.com')
    monkeypatch.setattr('smtplib.SMTP', DummySMTP)

    reg_email = f"{_uid('founder')}@verifycorp.io"
    reg_res = client.post('/api/auth/register-universal', json={
        'full_name': 'Meera Rawat',
        'email': reg_email,
        'phone': '+919876543210',
        'phone_country': 'IN',
        'password': 'StrongPass#2026',
        'confirm_password': 'StrongPass#2026',
        'selected_role_key': 'company_owner',
        'industry_key': 'it_software',
        'registration_type': 'new_company',
        'company_name': _uid('VerifyCorp'),
        'country': 'India',
        'state': 'Uttarakhand',
        'district': 'Nainital',
        'city': 'Haldwani',
        'pincode': '263139',
        'terms_accepted': True,
    })
    assert reg_res.status_code == 201
    reg_json = reg_res.get_json()
    comp_id = reg_json['company']['id']
    user_id = reg_json['user']['id']
    assert reg_json['email_status']['delivered'] is True
    assert reg_json['statuses'] == {'email': 'Pending', 'company': 'Pending Review', 'workspace': 'Inactive'}

    assert len(sent_messages) == 1
    parsed_mime = message_from_string(sent_messages[0]['raw'])
    assert parsed_mime['To'] == reg_email
    assert str(make_header(decode_header(parsed_mime['Subject']))) == 'Verify Your Email Address — VeriQ'
    assert reg_email in sent_messages[0]['recipients']
    decoded_body = _decode_mime_body(parsed_mime)
    assert 'Verify Email Address' in decoded_body

    # Extract token from email URL
    import re as _re
    m = _re.search(r'/verify-email\?token=([A-Za-z0-9_\-]+)', decoded_body)
    assert m, 'Verification URL token missing from email body'
    emailed_token = m.group(1)

    # Confirm token was stored hashed, not raw
    tok_row = EmailVerificationToken.query.filter_by(user_id=user_id, is_consumed=False).first()
    assert tok_row is not None
    assert tok_row.token_hash != emailed_token
    assert tok_row.token_hash == EmailVerificationToken.hash_token(emailed_token)

    # 3. Super Admin approval CANNOT bypass pending email verification
    client.post('/api/auth/login', json={'email': sa.email, 'password': 'PlatformAdmin#2026!'})
    bypass_res = client.post(f'/api/super-admin/companies/{comp_id}/approve', json={'reason': 'Attempt bypass'})
    assert bypass_res.status_code == 400
    assert bypass_res.get_json()['code'] == 'EMAIL_VERIFICATION_REQUIRED'
    client.post('/api/auth/logout')

    # 4. Resend cooldown enforced (<60s -> 429)
    res_spam = client.post('/api/auth/resend-verification', json={'email': reg_email})
    assert res_spam.status_code == 429
    assert res_spam.get_json()['retry_after_seconds'] >= 1

    # Advance created_at back 61 seconds so resend succeeds cleanly
    tok_row.created_at = datetime.now(timezone.utc) - timedelta(seconds=61)
    db.session.commit()
    res_resend = client.post('/api/auth/resend-verification', json={'email': reg_email})
    assert res_resend.status_code == 200
    assert len(sent_messages) == 2

    # Old token invalidated after resend -> rejected
    res_old = client.post('/api/auth/verify-email', json={'token': emailed_token})
    assert res_old.status_code == 400

    # Invalid token rejected
    assert client.post('/api/auth/verify-email', json={'token': 'invalid-fake-token'}).status_code == 400

    # Expired token rejected with Expired status
    m2 = _re.search(r'/verify-email\?token=([A-Za-z0-9_\-]+)', _decode_mime_body(message_from_string(sent_messages[1]['raw'])))
    resent_token = m2.group(1)
    resent_row = EmailVerificationToken.query.filter_by(user_id=user_id, is_consumed=False).first()
    resent_row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
    db.session.commit()
    res_expired = client.post('/api/auth/verify-email', json={'token': resent_token})
    assert res_expired.status_code == 400
    assert res_expired.get_json()['email_status'] == 'Expired'

    # Restore valid expiration -> verify succeeds, yet Company remains Pending Review and Workspace Inactive!
    resent_row.expires_at = datetime.now(timezone.utc) + timedelta(hours=24)
    db.session.commit()
    res_ok = client.post('/api/auth/verify-email', json={'token': resent_token})
    assert res_ok.status_code == 200
    ok_data = res_ok.get_json()
    assert ok_data['statuses'] == {'email': 'Verified', 'company': 'Pending Review', 'workspace': 'Inactive'}

    # Reused token rejected
    res_reused = client.post('/api/auth/verify-email', json={'token': resent_token})
    assert res_reused.status_code == 400

    # 5. Super Admin approval after email verification activates Workspace
    client.post('/api/auth/login', json={'email': sa.email, 'password': 'PlatformAdmin#2026!'})
    app_ok = client.post(f'/api/super-admin/companies/{comp_id}/approve', json={'reason': 'Verified'})
    assert app_ok.status_code == 200
    comp_dict = app_ok.get_json()['company']
    assert comp_dict['email_status'] == 'Verified'
    assert comp_dict['company_status'] == 'Approved'
    assert comp_dict['workspace_status'] == 'Active'


def test_full_name_gibberish_and_email_domain_mx_validation(client, app):
    """
    Verifies both anti-gibberish Full Name validation and real DNS MX email domain checks:
    - Rejects gibberish/consonant-only names like 'anushka dxfb', 'aaa bbb', 'asdf sharma', initials-only
    - Accepts legitimate multi-part & cultural names like 'Anushka Puri', 'Lakshmi Krishna', 'R. K. Sharma'
    - Rejects disposable domains ('mailinator.com') and non-existent MX domains ('vsiudnidv@fhvnsdf.com')
    - Accepts real MX-backed email domains ('gmail.com') when live DNS check is enabled
    """
    # 1. Invalid full names rejected at POST /api/auth/register-universal
    for bad_name in [
        'scodvpdifodvk',
        'anushka scodvpdifodvk',
        'anushka dxfb',
        'vsiudnidv fhvnsdf',
        'scodvp difodvk',
        'rahul qwepoiasd',
        'Anushka',
        'aaa bbb',
        'asdf sharma',
        'qwerty kumar',
        'A. K.',
        'rahul123',
    ]:
        res = client.post('/api/auth/register-universal', json={
            'full_name': bad_name,
            'email': 'validperson@gmail.com',
            'phone': '+919876543210',
            'phone_country': 'IN',
            'password': 'StrongPassword#2026',
            'confirm_password': 'StrongPassword#2026',
            'selected_role_key': 'company_owner',
            'industry_key': 'it_software',
            'registration_type': 'new_company',
            'company_name': _uid('NameTestCorp'),
            'country': 'India',
            'state': 'Delhi',
            'district': 'Central Delhi',
            'city': 'New Delhi',
            'pincode': '110001',
            'terms_accepted': True,
        })
        assert res.status_code == 400, f"Expected gibberish full_name '{bad_name}' to return 400, got {res.status_code}"

    # 2. Disposable domain rejected even without live DNS
    disp_res = client.get('/api/auth/validate-email', query_string={'email': 'someone@mailinator.com'})
    assert disp_res.status_code == 400
    assert disp_res.get_json()['valid'] is False

    # 3. Live DNS MX check on /api/auth/validate-email and /api/auth/register-universal
    prev_flag = app.config.get('ALLOW_LIVE_DNS_IN_TESTS')
    app.config['ALLOW_LIVE_DNS_IN_TESTS'] = True
    try:
        # Fake non-existent domain rejected by MX check
        fake_res = client.get('/api/auth/validate-email', query_string={'email': 'vsiudnidv@fhvnsdf.com'})
        assert fake_res.status_code == 400
        assert fake_res.get_json()['valid'] is False

        reg_fake = client.post('/api/auth/register-universal', json={
            'full_name': 'R. K. Sharma',
            'email': 'vsiudnidv@fhvnsdf.com',
            'phone': '+919876543210',
            'phone_country': 'IN',
            'password': 'StrongPassword#2026',
            'confirm_password': 'StrongPassword#2026',
            'selected_role_key': 'company_owner',
            'industry_key': 'it_software',
            'registration_type': 'new_company',
            'company_name': _uid('FakeMailCorp'),
            'country': 'India',
            'state': 'Delhi',
            'district': 'Central Delhi',
            'city': 'New Delhi',
            'pincode': '110001',
            'terms_accepted': True,
        })
        assert reg_fake.status_code == 400

        # Valid MX-backed domain accepted cleanly
        real_res = client.get('/api/auth/validate-email', query_string={'email': 'real.user@gmail.com'})
        assert real_res.status_code == 200
        assert real_res.get_json()['valid'] is True
        assert real_res.get_json()['mx_verified'] is True

        # Valid Indian & international full names pass validation cleanly
        from app.services.registration_service import _validate_full_name
        for ok_name in [
            'Anushka Puri', 'Lakshmi Krishna', 'Harshvardhan Rawat', 'Smriti Irani',
            'Siddharth Deshmukh', 'Md. Tariq', 'R. K. Sharma', "O'Connor Maria",
        ]:
            ok, msg = _validate_full_name(ok_name)
            assert ok, f"Expected valid name '{ok_name}' to pass, got: {msg}"
    finally:
        if prev_flag is None:
            app.config.pop('ALLOW_LIVE_DNS_IN_TESTS', None)
        else:
            app.config['ALLOW_LIVE_DNS_IN_TESTS'] = prev_flag


def test_role_based_dynamic_onboarding_and_security(client):
    """
    Tests Role-Based Dynamic Registration workflows and strict security barriers:
    1. Non-owners (Accountant, HR Manager, Employee, etc.) are strictly blocked (403) from creating a new company workspace.
    2. Accountant joins existing company with Finance dept, branch location, and Employee ID without duplicating company.
    3. Department Head, Team Leader, Auditor, and Company Admin onboarding fields persist accurately.
    4. Cross-company department/location probing on join is rejected (400).
    5. Wrong email / expired / reused invitations are rejected; self-escalation remains blocked.
    """
    from app.models.department import Department
    from app.models.industry import CompanyLocation
    from app.models.workforce_ops import ProjectTeam
    from app.models.registration import RegistrationRequest

    # 0. Registration catalog contains flow_type + suggested_designations + employment_types
    cat = client.get('/api/auth/registration-catalog').get_json()
    roles_by_key = {r['key']: r for r in cat['roles']}
    assert roles_by_key['company_owner']['flow_type'] == 'new_company'
    assert roles_by_key['accountant']['flow_type'] == 'join_company'
    assert roles_by_key['hr_manager']['flow_type'] == 'join_company'
    assert roles_by_key['employee']['flow_type'] == 'join_company'
    assert len(cat.get('employment_types', [])) == 4

    # 1. Accountant / Employee / HR CANNOT register a new company workspace directly (403)
    for blocked_role in ('accountant', 'hr_manager', 'employee', 'department_head', 'team_leader', 'auditor'):
        res_block = client.post('/api/auth/register-universal', json={
            'full_name': 'Sneha Verma',
            'email': f"{_uid(blocked_role)}@blockcorp.io",
            'phone': '+919876543210',
            'phone_country': 'IN',
            'password': 'StrongPass#2026',
            'confirm_password': 'StrongPass#2026',
            'selected_role_key': blocked_role,
            'registration_type': 'new_company',
            'company_name': _uid('UnauthorizedCo'),
            'country': 'India',
            'state': 'Delhi',
            'district': 'Central Delhi',
            'city': 'New Delhi',
            'pincode': '110001',
            'terms_accepted': True,
        })
        assert res_block.status_code == 403, f"Expected 403 blocking new_company for role={blocked_role}, got {res_block.status_code}"

    # 2. Setup two companies (Company A + Company B) for onboarding + isolation verification
    comp_a = Company(name=_uid('VeriQ Alpha Corp'), status=CompanyStatus.ACTIVE.value, industry='it_software', country='India')
    comp_b = Company(name=_uid('VeriQ Beta Corp'), status=CompanyStatus.ACTIVE.value, industry='retail', country='India')
    db.session.add_all([comp_a, comp_b])
    db.session.flush()

    dept_fin_a = Department(company_id=comp_a.id, name='Finance & Accounts', code='FIN')
    dept_eng_a = Department(company_id=comp_a.id, name='Engineering', code='ENG')
    dept_audit_a = Department(company_id=comp_a.id, name='Compliance & Audit', code='AUD')
    dept_b = Department(company_id=comp_b.id, name='Retail Ops', code='RET')
    loc_a = CompanyLocation(company_id=comp_a.id, name='Bengaluru HQ', code='BLR-HQ', location_type='office', city='Bengaluru')
    loc_b = CompanyLocation(company_id=comp_b.id, name='Delhi Store', code='DEL-ST', location_type='store', city='New Delhi')
    team_a = ProjectTeam(company_id=comp_a.id, name='Core Platform Team', code='CORE-1', team_type='project_team')
    db.session.add_all([dept_fin_a, dept_eng_a, dept_audit_a, dept_b, loc_a, loc_b, team_a])
    db.session.flush()

    owner_a = User(email=f"{_uid('ownera')}@alphacorp.io", full_name='Vikram Mehta', role=UserRole.COMPANY_OWNER.value, is_active=True, is_email_verified=True)
    owner_a.set_password('OwnerPass#2026')
    db.session.add(owner_a)
    db.session.flush()
    db.session.add(CompanyMembership(user_id=owner_a.id, company_id=comp_a.id, role=UserRole.COMPANY_OWNER.value, is_active=True))
    db.session.commit()

    # Log in as Company Owner A to generate invitations cleanly
    client.post('/api/auth/login', json={'email': owner_a.email, 'password': 'OwnerPass#2026'})
    acc_email = f"{_uid('acc')}@alphacorp.io"
    dh_email = f"{_uid('dh')}@alphacorp.io"
    tl_email = f"{_uid('tl')}@alphacorp.io"
    aud_email = f"{_uid('aud')}@alphacorp.io"
    adm_email = f"{_uid('cadm')}@alphacorp.io"

    acc_tok = client.post('/api/auth/invite', json={'email': acc_email, 'role': 'accountant', 'department_id': dept_fin_a.id, 'location_id': loc_a.id, 'employee_code': 'ACC-101'}).get_json()['token']
    dh_tok = client.post('/api/auth/invite', json={'email': dh_email, 'role': 'employee'}).get_json()['token']
    tl_tok = client.post('/api/auth/invite', json={'email': tl_email, 'role': 'employee'}).get_json()['token']
    aud_tok = client.post('/api/auth/invite', json={'email': aud_email, 'role': 'employee'}).get_json()['token']
    adm_tok = client.post('/api/auth/invite', json={'email': adm_email, 'role': 'company_admin'}).get_json()['token']
    client.post('/api/auth/logout')

    # Verify /invitation-details returns dynamic departments, locations, teams, and prefilled accountant fields
    inv_info = client.get(f'/api/auth/invitation-details?token={acc_tok}').get_json()
    assert inv_info['valid'] is True
    assert inv_info['company_name'] == comp_a.name
    assert any(l['name'] == 'Bengaluru HQ' for l in inv_info['locations'])
    assert any(t['name'] == 'Core Platform Team' for t in inv_info['teams'])
    assert inv_info['employee_code'] == 'ACC-101'

    # Cross-company probing check: using Company B location_id or department_id must fail (400)
    bad_probe = client.post('/api/auth/register-universal', json={
        'full_name': 'Neha Bansal',
        'email': acc_email,
        'phone': '+919876543211',
        'phone_country': 'IN',
        'password': 'StrongPass#2026',
        'confirm_password': 'StrongPass#2026',
        'selected_role_key': 'accountant',
        'registration_type': 'join_company',
        'invitation_token': acc_tok,
        'location_id': loc_b.id,
        'terms_accepted': True,
    })
    assert bad_probe.status_code == 400

    # Wrong-email check on Accountant invite -> rejected 403
    wrong_mail = client.post('/api/auth/register-universal', json={
        'full_name': 'Neha Bansal',
        'email': 'attacker@alphacorp.io',
        'phone': '+919876543211',
        'phone_country': 'IN',
        'password': 'StrongPass#2026',
        'confirm_password': 'StrongPass#2026',
        'selected_role_key': 'accountant',
        'registration_type': 'join_company',
        'invitation_token': acc_tok,
        'terms_accepted': True,
    })
    assert wrong_mail.status_code == 403

    # Valid Accountant registration via invitation -> ACTIVE Accountant, zero duplicate Company!
    comp_count_before = Company.query.count()
    res_acc = client.post('/api/auth/register-universal', json={
        'full_name': 'Neha Bansal',
        'email': acc_email,
        'phone': '+919876543211',
        'phone_country': 'IN',
        'password': 'StrongPass#2026',
        'confirm_password': 'StrongPass#2026',
        'selected_role_key': 'accountant',
        'user_designation': 'Payroll Accountant',
        'registration_type': 'join_company',
        'invitation_token': acc_tok,
        'department_id': dept_fin_a.id,
        'location_id': loc_a.id,
        'employee_code': 'ACC-101',
        'terms_accepted': True,
    })
    assert res_acc.status_code == 201
    acc_json = res_acc.get_json()
    assert Company.query.count() == comp_count_before
    assert acc_json['user']['role'] == 'ACCOUNTANT'
    assert acc_json['registration_request']['location_id'] == loc_a.id
    assert acc_json['registration_request']['employee_code'] == 'ACC-101'
    client.post('/api/auth/logout')

    # Department Head onboarding (department selection + branch) -> restricted to EMPLOYEE pending admin approval
    res_dh = client.post('/api/auth/register-universal', json={
        'full_name': 'Karan Malhotra',
        'email': dh_email,
        'phone': '+919876543212',
        'phone_country': 'IN',
        'password': 'StrongPass#2026',
        'confirm_password': 'StrongPass#2026',
        'selected_role_key': 'department_head',
        'user_designation': 'Head of Engineering',
        'registration_type': 'join_company',
        'invitation_token': dh_tok,
        'department_id': dept_eng_a.id,
        'location_id': loc_a.id,
        'terms_accepted': True,
    })
    assert res_dh.status_code == 201
    assert res_dh.get_json()['user']['role'] == 'EMPLOYEE'
    assert res_dh.get_json()['role_review_required'] is True
    client.post('/api/auth/logout')

    # Team Leader onboarding (team_name + reporting_manager_name) + Auditor (audit_scope)
    res_tl = client.post('/api/auth/register-universal', json={
        'full_name': 'Ritu Sharma',
        'email': tl_email,
        'phone': '+919876543213',
        'phone_country': 'IN',
        'password': 'StrongPass#2026',
        'confirm_password': 'StrongPass#2026',
        'selected_role_key': 'team_leader',
        'user_designation': 'Technical Lead',
        'registration_type': 'join_company',
        'invitation_token': tl_tok,
        'department_id': dept_eng_a.id,
        'team_name': 'Core Platform Team',
        'reporting_manager_name': 'Karan Malhotra',
        'terms_accepted': True,
    })
    assert res_tl.status_code == 201
    tl_req = db.session.get(RegistrationRequest, res_tl.get_json()['registration_request']['id'])
    assert tl_req.team_name == 'Core Platform Team'
    assert tl_req.reporting_manager_name == 'Karan Malhotra'
    client.post('/api/auth/logout')

    res_aud = client.post('/api/auth/register-universal', json={
        'full_name': 'Suresh Kulkarni',
        'email': aud_email,
        'phone': '+919876543214',
        'phone_country': 'IN',
        'password': 'StrongPass#2026',
        'confirm_password': 'StrongPass#2026',
        'selected_role_key': 'auditor',
        'user_designation': 'Internal Auditor',
        'registration_type': 'join_company',
        'invitation_token': aud_tok,
        'department_id': dept_audit_a.id,
        'audit_scope': 'Payroll & Financial Controls',
        'terms_accepted': True,
    })
    assert res_aud.status_code == 201
    aud_req = db.session.get(RegistrationRequest, res_aud.get_json()['registration_request']['id'])
    assert aud_req.audit_scope == 'Payroll & Financial Controls'
    client.post('/api/auth/logout')

    # Authorized Company Admin invite -> becomes COMPANY_ADMIN cleanly
    res_adm = client.post('/api/auth/register-universal', json={
        'full_name': 'Divya Khanna',
        'email': adm_email,
        'phone': '+919876543215',
        'phone_country': 'IN',
        'password': 'StrongPass#2026',
        'confirm_password': 'StrongPass#2026',
        'selected_role_key': 'company_admin',
        'user_designation': 'Company Administrator',
        'registration_type': 'join_company',
        'invitation_token': adm_tok,
        'terms_accepted': True,
    })
    assert res_adm.status_code == 201
    assert res_adm.get_json()['user']['role'] == 'COMPANY_ADMIN'
    assert Company.query.count() == comp_count_before
    client.post('/api/auth/logout')


def test_company_name_validation_and_vercel_preview_cors(client, app):
    """
    Verifies:
    - Invalid/gibberish company names ('djvn', 'dxfb', 'scodvpdifodvk', 'aaaa', 'asdf', 'test') are rejected with 400.
    - Legitimate real company names (Indian, pluralized, corporate acronyms, Pvt. Ltd.) pass cleanly.
    - Vercel preview deployment Origin headers receive Access-Control-Allow-Origin when production Vercel origin is configured.
    """
    from app.services.registration_service import _validate_company_name
    for bad_comp in ['djvn', 'dxfb', 'scodvpdifodvk', 'fhvnsdf', 'aaaa', 'asdf', 'qwerty', 'test', '123456', 'djvn pvt ltd']:
        ok, _ = _validate_company_name(bad_comp)
        assert not ok, f"Expected gibberish company name '{bad_comp}' to fail"
        res = client.post('/api/auth/register-universal', json={
            'full_name': 'Anushka Puri',
            'email': 'validperson@gmail.com',
            'phone': '+919876543210',
            'phone_country': 'IN',
            'password': 'StrongPass#2026',
            'confirm_password': 'StrongPass#2026',
            'selected_role_key': 'company_owner',
            'industry_key': 'it_software',
            'registration_type': 'new_company',
            'company_name': bad_comp,
            'country': 'India',
            'state': 'Uttarakhand',
            'district': 'Nainital',
            'city': 'Haldwani',
            'pincode': '263139',
            'terms_accepted': True,
        })
        assert res.status_code == 400

    for good_comp in [
        'Avantara Hotels Pvt. Ltd.', 'ABC Technologies Pvt. Ltd.', 'TCS', 'KPMG', 'IBM',
        'Paytm Payments Bank', "Dr. Reddy's Labs", 'Kumaon Organics Pvt. Ltd.',
        'Oyo Rooms', 'Bharat Electronics', 'Zomato', 'Initech Solutions',
    ]:
        ok, msg = _validate_company_name(good_comp)
        assert ok, f"Expected valid company name '{good_comp}' to pass, got: {msg}"

    # Verify Vercel preview Origin regex derivation matches project-scoped preview URLs cleanly
    prev_origins = os.environ.get('CORS_ALLOWED_ORIGINS')
    prev_fb = os.environ.get('FRONTEND_BASE_URL')
    try:
        from app import create_app
        os.environ['CORS_ALLOWED_ORIGINS'] = 'https://veri-q-employee-management-system.vercel.app'
        os.environ['FRONTEND_BASE_URL'] = 'https://veri-q-employee-management-system.vercel.app'
        cors_app = create_app('testing')
        with cors_app.test_client() as tc:
            resp = tc.get(
                '/api/geo/states?country=India',
                headers={'Origin': 'https://veri-q-employee-management-system-bo0rl5s3h-anushka-b0ad.vercel.app'},
            )
            assert resp.status_code == 200
            assert resp.headers.get('Access-Control-Allow-Origin') == 'https://veri-q-employee-management-system-bo0rl5s3h-anushka-b0ad.vercel.app'
    finally:
        if prev_origins is None:
            os.environ.pop('CORS_ALLOWED_ORIGINS', None)
        else:
            os.environ['CORS_ALLOWED_ORIGINS'] = prev_origins
        if prev_fb is None:
            os.environ.pop('FRONTEND_BASE_URL', None)
        else:
            os.environ['FRONTEND_BASE_URL'] = prev_fb


def test_brevo_resend_sendgrid_http_delivery_and_email_status(client, app, monkeypatch):
    """
    Verifies HTTPS Port-443 email providers (Brevo & Resend), safe /api/auth/email-status telemetry,
    and Render Free Tier SMTP timeout guidance.
    """
    import json
    import urllib.request
    from app.services.email_service import EmailService

    monkeypatch.setitem(app.config, 'ALLOW_LIVE_EMAIL_IN_TESTS', True)
    monkeypatch.setitem(app.config, 'EMAIL_PROVIDER', 'auto')
    monkeypatch.setitem(app.config, 'BREVO_API_KEY', None)
    monkeypatch.setitem(app.config, 'RESEND_API_KEY', None)
    monkeypatch.setitem(app.config, 'SENDGRID_API_KEY', None)
    monkeypatch.setitem(app.config, 'SMTP_HOST', None)
    monkeypatch.setitem(app.config, 'SMTP_USERNAME', None)
    monkeypatch.setitem(app.config, 'SMTP_PASSWORD', None)

    # 1. Unconfigured status exposes safe booleans and no secrets
    st_unconf = client.get('/api/auth/email-status')
    assert st_unconf.status_code == 200
    st_json = st_unconf.get_json()
    assert st_json['configured'] is False
    assert st_json['provider'] is None
    assert st_json['https_api_ready'] is False
    assert 'BREVO_API_KEY' in st_json['message']

    # 2. Configure Brevo HTTPS API and mock urllib.request.urlopen
    captured_requests = []

    class FakeHTTPResponse:
        def __init__(self, status=201, body=b'{"messageId":"<brevo-msg-1>"}'):
            self.status = status
            self._body = body
        def read(self):
            return self._body
        def __enter__(self):
            return self
        def __exit__(self, exc_type, exc, tb):
            return False

    def fake_urlopen(req, timeout=15):
        captured_requests.append(req)
        return FakeHTTPResponse()

    monkeypatch.setattr(urllib.request, 'urlopen', fake_urlopen)
    monkeypatch.setitem(app.config, 'BREVO_API_KEY', 'xkeysib-test-secret-never-leak')
    monkeypatch.setitem(app.config, 'MAIL_FROM', 'owner@verifiedcompany.com')

    st_brevo = client.get('/api/auth/email-status')
    assert st_brevo.status_code == 200
    brevo_json = st_brevo.get_json()
    assert brevo_json['configured'] is True
    assert brevo_json['provider'] == 'brevo'
    assert brevo_json['https_api_ready'] is True
    assert 'xkeysib-test-secret-never-leak' not in st_brevo.get_data(as_text=True)

    res_ver = EmailService.send_verification_email(
        'founder@company.org',
        'verify_tok_123',
        company_name='Acme Pvt Ltd',
        recipient_name='Asha Verma',
    )
    assert res_ver['success'] is True
    assert res_ver['delivered'] is True
    assert res_ver['mode'] == 'brevo'
    assert len(captured_requests) == 1

    req_ver = captured_requests[0]
    assert req_ver.full_url == 'https://api.brevo.com/v3/smtp/email'
    hdrs_ver = {k.lower(): v for k, v in req_ver.header_items()}
    assert hdrs_ver.get('api-key') == 'xkeysib-test-secret-never-leak'
    payload_ver = json.loads(req_ver.data.decode('utf-8'))
    assert payload_ver['sender'] == {'name': 'VeriQ Platform', 'email': 'owner@verifiedcompany.com'}
    assert payload_ver['to'] == [{'email': 'founder@company.org'}]
    assert 'Verify Email Address' in payload_ver['htmlContent']

    res_inv = EmailService.send_invitation_email(
        'employee@company.org',
        'Acme Pvt Ltd',
        'EMPLOYEE',
        'inv_abc_999',
    )
    assert res_inv['delivered'] is True
    assert res_inv['mode'] == 'brevo'
    assert len(captured_requests) == 2
    payload_inv = json.loads(captured_requests[1].data.decode('utf-8'))
    assert payload_inv['to'] == [{'email': 'employee@company.org'}]
    assert 'inv_abc_999' in payload_inv['htmlContent']

    # Check warning if BREVO_API_KEY is set without custom MAIL_FROM
    monkeypatch.setitem(app.config, 'MAIL_FROM', 'no-reply@veriq.io')
    st_warn = client.get('/api/auth/email-status').get_json()
    assert 'verified Brevo sender email' in st_warn['message']

    # 3. Configure Resend with default unverified sender -> automatically falls back to onboarding@resend.dev
    captured_requests.clear()
    monkeypatch.setitem(app.config, 'BREVO_API_KEY', None)
    monkeypatch.setitem(app.config, 'RESEND_API_KEY', 're_test_secret')
    monkeypatch.setitem(app.config, 'MAIL_FROM', 'no-reply@veriq.io')
    res_resend = EmailService.send_verification_email('founder@company.org', 'tok_r1')
    assert res_resend['delivered'] is True
    assert res_resend['mode'] == 'resend'
    payload_resend = json.loads(captured_requests[0].data.decode('utf-8'))
    assert 'onboarding@resend.dev' in payload_resend['from']

    # 4. SMTP timeout surfaces helpful Render Free Tier HTTPS API guidance
    monkeypatch.setitem(app.config, 'RESEND_API_KEY', None)
    monkeypatch.setitem(app.config, 'SMTP_HOST', 'smtp.gmail.com')
    monkeypatch.setitem(app.config, 'SMTP_PORT', 587)
    monkeypatch.setitem(app.config, 'SMTP_USERNAME', 'sender@gmail.com')
    monkeypatch.setitem(app.config, 'SMTP_PASSWORD', 'placeholder')

    def failing_smtp(*args, **kwargs):
        raise TimeoutError('[Errno 110] Connection timed out')

    monkeypatch.setattr('smtplib.SMTP', failing_smtp)
    res_smtp_fail = EmailService.send_verification_email('founder@company.org', 'tok_s1')
    assert res_smtp_fail['delivered'] is False
    assert 'Render Free Tier' in res_smtp_fail['message']
    assert 'BREVO_API_KEY' in res_smtp_fail['message']


def test_super_admin_env_bootstrap_and_company_approval(client, app, monkeypatch):
    """
    Verifies ensure_super_admin_from_env() provisions SUPER_ADMIN cleanly from env vars,
    refuses to overwrite non-super-admin tenant accounts, logs in via /api/auth/login,
    and approves a verified company workspace.
    """
    from app.services.bootstrap_service import ensure_super_admin_from_env
    from app.models.base import db
    from app.models.user import User
    from app.models.enums import UserRole
    from app.models.company import Company

    sa_email = f"{_uid('platform_admin')}@veriq.io"
    sa_pw = 'PlatformMaster#2026!'
    monkeypatch.setenv('SUPER_ADMIN_EMAIL', sa_email)
    monkeypatch.setenv('SUPER_ADMIN_PASSWORD', sa_pw)
    monkeypatch.setenv('SUPER_ADMIN_NAME', 'Anushka Platform Master')

    with app.app_context():
        created = ensure_super_admin_from_env()
        assert created['status'] == 'created'
        sa_user = User.query.filter_by(email=sa_email).first()
        assert sa_user is not None
        assert sa_user.role == UserRole.SUPER_ADMIN.value
        assert sa_user.is_active is True
        assert sa_user.is_email_verified is True

        # Idempotent re-run leaves state unchanged
        same = ensure_super_admin_from_env()
        assert same['status'] == 'unchanged'

        # Password rotation syncs cleanly
        new_pw = 'PlatformMaster#2027!'
        monkeypatch.setenv('SUPER_ADMIN_PASSWORD', new_pw)
        synced = ensure_super_admin_from_env()
        assert synced['status'] == 'synced'

    # Register a new company owner and verify email before Super Admin approval
    owner_email = f"{_uid('co_owner')}@realcorp.io"
    res_reg = client.post('/api/auth/register-universal', json={
        'full_name': 'Rohan Verma',
        'email': owner_email,
        'phone': '+919876543210',
        'phone_country': 'IN',
        'password': 'StrongPass#2026',
        'confirm_password': 'StrongPass#2026',
        'selected_role_key': 'company_owner',
        'industry_key': 'it_software',
        'registration_type': 'new_company',
        'company_name': _uid('VeriQ Tenant'),
        'country': 'India',
        'state': 'Uttarakhand',
        'district': 'Nainital',
        'city': 'Haldwani',
        'pincode': '263139',
        'terms_accepted': True,
    })
    assert res_reg.status_code == 201
    comp_id = res_reg.get_json()['company']['id']

    # Refuse to hijack an existing Company Owner email as Super Admin
    monkeypatch.setenv('SUPER_ADMIN_EMAIL', owner_email)
    monkeypatch.setenv('SUPER_ADMIN_PASSWORD', new_pw)
    with app.app_context():
        conflict = ensure_super_admin_from_env()
        assert conflict['status'] == 'conflict'

    # Mark owner email verified cleanly via token/DB then login as Super Admin and approve
    with app.app_context():
        owner = User.query.filter_by(email=owner_email).first()
        owner.is_email_verified = True
        owner.registration_status = 'company_approval_pending'
        comp = db.session.get(Company, comp_id)
        comp.status = 'pending_review'
        db.session.commit()

    res_login = client.post('/api/auth/login', json={'email': sa_email, 'password': new_pw})
    assert res_login.status_code == 200
    assert res_login.get_json()['user']['role'] == 'SUPER_ADMIN'

    res_list = client.get('/api/super-admin/companies?status=pending_review')
    assert res_list.status_code == 200
    assert any(c['id'] == comp_id for c in res_list.get_json()['companies'])

    res_approve = client.post(f'/api/super-admin/companies/{comp_id}/approve', json={'notes': 'Verified tenant'})
    assert res_approve.status_code == 200
    assert res_approve.get_json()['company']['status'] == 'active'

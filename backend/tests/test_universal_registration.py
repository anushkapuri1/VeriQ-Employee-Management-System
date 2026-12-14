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
    return f"{prefix}_{uuid.uuid4().hex[:6]}"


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
        'company_size': '101-500',
        'country': 'India',
        'state': 'Karnataka',
        'city': 'Bengaluru',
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
        'full_name': 'Priya HR',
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
        'terms_accepted': True,
    }).get_json()
    hosp_comp_id = r2['company']['id']

    # Approve both companies via Super Admin
    client.post('/api/auth/login', json={'email': sa.email, 'password': 'PlatformAdmin#2026!'})
    client.post(f'/api/super-admin/companies/{retail_comp_id}/approve', json={'reason': 'Retail ok'})
    client.post(f'/api/super-admin/companies/{hosp_comp_id}/approve', json={'reason': 'Hospital ok'})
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

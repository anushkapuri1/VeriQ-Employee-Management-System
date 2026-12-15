from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from flask_login import current_user
from app.models.base import db
from app.models.rbac import Permission, Role, RolePermission, UserPermission
from app.models.company import CompanyMembership
from app.models.user import User
from app.models.enums import UserRole, RegistrationStatus
from app.models.registration import RoleAssignmentRequest, RegistrationRequest, UserDesignation
from app.models.notification import Notification
from app.services.rbac_service import RBACService
from app.services.audit_service import AuditService
from app.utils.decorators import auth_required, company_admin_required, permission_required
from app.utils.tenant import get_current_company_id

roles_bp = Blueprint('roles', __name__, url_prefix='/api/roles')


@roles_bp.route('/permissions', methods=['GET'])
@auth_required
def list_permissions():
    """Lists all system permissions grouped by module."""
    RBACService.ensure_permissions_seeded()
    perms = Permission.query.order_by(Permission.module.asc(), Permission.code.asc()).all()
    return jsonify({'permissions': [p.to_dict() for p in perms]}), 200


@roles_bp.route('', methods=['GET'])
@auth_required
def list_company_roles():
    """Lists custom/configurable roles for the authenticated company."""
    company_id = get_current_company_id()
    RBACService.seed_company_custom_roles(company_id)
    roles = Role.query.filter_by(company_id=company_id).order_by(Role.name.asc()).all()
    return jsonify({'roles': [r.to_dict() for r in roles]}), 200


@roles_bp.route('', methods=['POST'])
@permission_required('roles.manage')
def create_custom_role():
    """Allows Company Owner/Admin to create a custom role (e.g., Project Manager, Store Manager, Nursing Supervisor)."""
    company_id = get_current_company_id()
    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    code = (data.get('code') or name.upper().replace(' ', '_')).strip()
    perm_codes = data.get('permissions') or []

    if not name or not code:
        return jsonify({'error': 'Role name is required.'}), 400

    if Role.query.filter_by(company_id=company_id, code=code).first():
        return jsonify({'error': f"Role code '{code}' already exists."}), 409

    RBACService.ensure_permissions_seeded()
    role = Role(
        company_id=company_id,
        code=code,
        name=name,
        description=(data.get('description') or '').strip() or None,
        is_system=False,
        is_active=True
    )
    db.session.add(role)
    db.session.flush()

    valid_perms = {p.code: p for p in Permission.query.filter(Permission.code.in_(perm_codes)).all()}
    for pc in perm_codes:
        if pc in valid_perms:
            db.session.add(RolePermission(role_id=role.id, permission_id=valid_perms[pc].id))

    db.session.commit()

    AuditService.log_event(
        action="CUSTOM_ROLE_CREATED",
        actor=current_user,
        company_id=company_id,
        entity_type="role",
        entity_id=role.id,
        details={'role_name': role.name, 'permission_count': len(valid_perms)}
    )
    return jsonify({'message': 'Custom role created.', 'role': role.to_dict()}), 201


@roles_bp.route('/<int:role_id>', methods=['PUT', 'PATCH'])
@permission_required('roles.manage')
def update_custom_role(role_id: int):
    company_id = get_current_company_id()
    role = Role.query.filter_by(id=role_id, company_id=company_id).first()
    if not role:
        return jsonify({'error': 'Role not found.'}), 404

    data = request.get_json() or {}
    if 'name' in data and data['name'].strip():
        role.name = data['name'].strip()
    if 'description' in data:
        role.description = (data['description'] or '').strip() or None
    if 'is_active' in data:
        role.is_active = bool(data['is_active'])

    if 'permissions' in data and isinstance(data['permissions'], list):
        RolePermission.query.filter_by(role_id=role.id).delete()
        valid_perms = Permission.query.filter(Permission.code.in_(data['permissions'])).all()
        for p in valid_perms:
            db.session.add(RolePermission(role_id=role.id, permission_id=p.id))

    db.session.commit()
    AuditService.log_event(
        action="CUSTOM_ROLE_UPDATED",
        actor=current_user,
        company_id=company_id,
        entity_type="role",
        entity_id=role.id,
        details={'role_name': role.name}
    )
    return jsonify({'message': 'Role updated successfully.', 'role': role.to_dict()}), 200


@roles_bp.route('/assign', methods=['POST'])
@permission_required('users.manage')
def assign_user_role():
    """Assigns a built-in role or custom company role to a company member."""
    company_id = get_current_company_id()
    data = request.get_json() or {}
    user_id = data.get('user_id')
    base_role = (data.get('role') or '').upper()
    custom_role_id = data.get('custom_role_id')

    if not user_id:
        return jsonify({'error': 'user_id is required.'}), 400

    # Prevent privilege escalation to SUPER_ADMIN
    if base_role == UserRole.SUPER_ADMIN.value:
        return jsonify({'error': 'Cannot elevate any company user to Platform Super Admin.'}), 403

    membership = CompanyMembership.query.filter_by(user_id=user_id, company_id=company_id).first()
    user = db.session.get(User, user_id)
    if not membership or not user:
        return jsonify({'error': 'User membership not found in your company.'}), 404

    if base_role in [r.value for r in UserRole if r != UserRole.SUPER_ADMIN]:
        membership.role = base_role
        user.role = base_role

    if custom_role_id is not None:
        if custom_role_id == '' or custom_role_id == 0:
            membership.custom_role_id = None
        else:
            crole = Role.query.filter_by(id=custom_role_id, company_id=company_id).first()
            if not crole:
                return jsonify({'error': 'Custom role not found in your company.'}), 404
            membership.custom_role_id = crole.id

    db.session.commit()
    AuditService.log_event(
        action="USER_ROLE_ASSIGNED",
        actor=current_user,
        company_id=company_id,
        entity_type="user",
        entity_id=user.id,
        details={'target_email': user.email, 'role': user.role, 'custom_role_id': membership.custom_role_id}
    )
    return jsonify({'message': 'User role and permissions updated.', 'user': user.to_dict()}), 200


@roles_bp.route('/assignment-requests', methods=['GET'])
@permission_required('users.manage')
def list_role_assignment_requests():
    """Lists pending and historical user role/custom designation requests for Company Admin review."""
    company_id = get_current_company_id()
    status_filter = (request.args.get('status') or '').strip().lower()
    query = RoleAssignmentRequest.query.filter_by(company_id=company_id)
    if status_filter and status_filter != 'all':
        query = query.filter_by(status=status_filter)
    items = query.order_by(RoleAssignmentRequest.created_at.desc()).all()
    return jsonify({'requests': [item.to_dict() for item in items]}), 200


@roles_bp.route('/assignment-requests/<int:req_id>/decide', methods=['POST'])
@permission_required('users.manage')
def decide_role_assignment_request(req_id: int):
    """Approves (maps to an authorized system role / custom role) or rejects a user's requested role/designation."""
    company_id = get_current_company_id()
    req_obj = RoleAssignmentRequest.query.filter_by(id=req_id, company_id=company_id).first()
    if not req_obj:
        return jsonify({'error': 'Role assignment request not found.'}), 404
    if req_obj.status != 'pending':
        return jsonify({'error': f"Request has already been finalized ({req_obj.status})."}), 409
    if req_obj.user_id == current_user.id:
        return jsonify({'error': 'Self-approval of role assignment requests is prohibited.'}), 403

    data = request.get_json() or {}
    decision = (data.get('decision') or '').strip().lower()
    review_notes = (data.get('review_notes') or '').strip() or None

    if decision not in ('approve', 'reject'):
        return jsonify({'error': "Decision must be 'approve' or 'reject'."}), 400

    now = datetime.now(timezone.utc)
    target_user = db.session.get(User, req_obj.user_id)
    membership = CompanyMembership.query.filter_by(user_id=req_obj.user_id, company_id=company_id).first()
    if not target_user or not membership:
        return jsonify({'error': 'Target user membership no longer exists.'}), 404

    if decision == 'approve':
        raw_sys_role = (data.get('assigned_system_role') or req_obj.proposed_system_role or UserRole.EMPLOYEE.value).upper()
        if raw_sys_role == UserRole.SUPER_ADMIN.value:
            return jsonify({'error': 'Cannot elevate any company user to Platform Super Admin.'}), 403
        if raw_sys_role not in [r.value for r in UserRole if r != UserRole.SUPER_ADMIN]:
            raw_sys_role = UserRole.EMPLOYEE.value

        custom_role_id = data.get('assigned_custom_role_id')
        if custom_role_id:
            crole = Role.query.filter_by(id=custom_role_id, company_id=company_id).first()
            if not crole:
                return jsonify({'error': 'Selected custom role does not belong to your company.'}), 404
            membership.custom_role_id = crole.id
            req_obj.assigned_custom_role_id = crole.id

        membership.role = raw_sys_role
        target_user.role = raw_sys_role
        target_user.registration_status = RegistrationStatus.ACTIVE.value
        req_obj.assigned_system_role = raw_sys_role
        req_obj.status = 'approved'
        req_obj.reviewed_by_id = current_user.id
        req_obj.review_notes = review_notes
        req_obj.reviewed_at = now

        if req_obj.registration_request_id:
            RegistrationRequest.query.filter_by(id=req_obj.registration_request_id).update({'status': RegistrationStatus.ACTIVE.value})

        UserDesignation.query.filter_by(user_id=target_user.id, company_id=company_id).update({
            'verified_by_id': current_user.id,
            'verified_at': now
        })

        db.session.add(Notification(
            user_id=target_user.id,
            title='Role Assignment Approved',
            message=f"Your designation '{req_obj.requested_designation}' was mapped to {raw_sys_role}.",
            type='success'
        ))
        audit_action = 'ROLE_ASSIGNMENT_APPROVED'
    else:
        req_obj.status = 'rejected'
        req_obj.reviewed_by_id = current_user.id
        req_obj.review_notes = review_notes
        req_obj.reviewed_at = now
        target_user.registration_status = RegistrationStatus.ACTIVE.value
        if req_obj.registration_request_id:
            RegistrationRequest.query.filter_by(id=req_obj.registration_request_id).update({'status': RegistrationStatus.ACTIVE.value})
        db.session.add(Notification(
            user_id=target_user.id,
            title='Requested Role Not Granted',
            message=f"Your requested role '{req_obj.requested_role_label}' was declined; baseline {membership.role} access remains.",
            type='warning'
        ))
        audit_action = 'ROLE_ASSIGNMENT_REJECTED'

    db.session.commit()
    AuditService.log_event(
        action=audit_action,
        actor=current_user,
        company_id=company_id,
        entity_type='role_assignment_request',
        entity_id=req_obj.id,
        details={
            'target_email': target_user.email,
            'decision': decision,
            'assigned_system_role': req_obj.assigned_system_role,
            'assigned_custom_role_id': req_obj.assigned_custom_role_id,
        }
    )
    return jsonify({'message': f'Role request {req_obj.status}.', 'request': req_obj.to_dict()}), 200


@roles_bp.route('/user-permissions/<int:user_id>', methods=['GET', 'PUT'])
@permission_required('roles.manage')
def manage_user_explicit_permissions(user_id: int):
    """Views or sets explicit per-user permission grants/revocations within the company."""
    company_id = get_current_company_id()
    membership = CompanyMembership.query.filter_by(user_id=user_id, company_id=company_id).first()
    target_user = db.session.get(User, user_id)
    if not membership or not target_user:
        return jsonify({'error': 'User not found in your company.'}), 404

    if request.method == 'GET':
        overrides = UserPermission.query.filter_by(company_id=company_id, user_id=user_id).all()
        return jsonify({
            'user_id': user_id,
            'effective_permissions': target_user.get_permissions(),
            'overrides': [o.to_dict() for o in overrides],
        }), 200

    data = request.get_json() or {}
    grants = data.get('grant') or []
    revokes = data.get('revoke') or []
    RBACService.ensure_permissions_seeded()
    perm_by_code = {p.code: p for p in Permission.query.all()}

    for code in grants:
        p = perm_by_code.get(code)
        if not p:
            continue
        ov = UserPermission.query.filter_by(company_id=company_id, user_id=user_id, permission_id=p.id).first()
        if ov:
            ov.granted = True
            ov.granted_by_id = current_user.id
        else:
            db.session.add(UserPermission(company_id=company_id, user_id=user_id, permission_id=p.id, granted=True, granted_by_id=current_user.id))

    for code in revokes:
        p = perm_by_code.get(code)
        if not p:
            continue
        ov = UserPermission.query.filter_by(company_id=company_id, user_id=user_id, permission_id=p.id).first()
        if ov:
            ov.granted = False
            ov.granted_by_id = current_user.id
        else:
            db.session.add(UserPermission(company_id=company_id, user_id=user_id, permission_id=p.id, granted=False, granted_by_id=current_user.id))

    db.session.commit()
    AuditService.log_event(
        action='USER_EXPLICIT_PERMISSIONS_UPDATED',
        actor=current_user,
        company_id=company_id,
        entity_type='user',
        entity_id=user_id,
        details={'granted': grants, 'revoked': revokes}
    )
    return jsonify({
        'message': 'Explicit permissions updated.',
        'effective_permissions': target_user.get_permissions(),
    }), 200

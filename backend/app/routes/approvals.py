from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from flask_login import current_user
from sqlalchemy import or_
from app.models.base import db
from app.models.enums import UserRole, ApprovalStatus, ApprovalCategory
from app.models.approval import ApprovalRequest, ApprovalRequestHistory, ApprovalPolicy
from app.services.approval_service import ApprovalService
from app.utils.decorators import auth_required, company_admin_required, hr_manager_required

approvals_bp = Blueprint('approvals', __name__, url_prefix='/api/approvals')

def _sanitize_approval_payload(req_dict):
    """Redacts raw banking numbers and unauthorized current salary figures for non-financial reviewers."""
    can_salary = current_user.has_permission('employee.salary.read') or current_user.has_permission('approvals.decide')
    for bucket in ('current_values', 'proposed_values'):
        vals = req_dict.get(bucket)
        if not isinstance(vals, dict):
            continue
        cleaned = dict(vals)
        for k in ('account_number', 'routing_or_ifsc', 'ifsc', 'routing_number'):
            if k in cleaned and cleaned[k]:
                v = str(cleaned[k])
                cleaned[k] = f"XXXX{v[-4:]}" if len(v) >= 4 else "XXXX"
        if bucket == 'current_values' and not can_salary and 'base_salary' in cleaned:
            cleaned['base_salary'] = 'Restricted'
        req_dict[bucket] = cleaned
    return req_dict


@approvals_bp.route('', methods=['GET'])
@hr_manager_required
def list_approvals():
    """
    List approval requests for the company.
    - Company Admin: views all company approval requests.
    - HR Manager: views all company approval requests with focus on ones they requested.
    """
    company_id = current_user.primary_company_id
    page = int(request.args.get('page', 1))
    per_page = min(int(request.args.get('per_page', 25)), 100)
    status = request.args.get('status', '').strip().lower()
    category = request.args.get('category', '').strip().lower()
    search = request.args.get('search', '').strip()

    query = ApprovalRequest.query.filter_by(company_id=company_id)

    if status and status != 'all':
        if status in ('pending', 'pending_approval'):
            query = query.filter(ApprovalRequest.status.in_(['pending', 'pending_approval']))
        else:
            query = query.filter_by(status=status)
    if category:
        query = query.filter_by(category=category)
    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            or_(
                ApprovalRequest.title.ilike(search_filter),
                ApprovalRequest.description.ilike(search_filter)
            )
        )

    total = query.count()
    items = query.order_by(ApprovalRequest.created_at.desc()).offset((page - 1) * per_page).limit(per_page).all()

    return jsonify({
        'requests': [_sanitize_approval_payload(req.to_dict()) for req in items],
        'total': total,
        'page': page,
        'per_page': per_page
    }), 200


@approvals_bp.route('/<int:request_id>', methods=['GET'])
@hr_manager_required
def get_approval_detail(request_id: int):
    """Get single approval request details."""
    company_id = current_user.primary_company_id
    req = db.session.get(ApprovalRequest, request_id)
    if not req or req.company_id != company_id:
        return jsonify({'error': 'Approval request not found.'}), 404

    return jsonify({'request': _sanitize_approval_payload(req.to_dict())}), 200


@approvals_bp.route('/<int:request_id>/approve', methods=['POST'])
@company_admin_required
def approve_request(request_id: int):
    """Company Admin authorizes the request and applies changes transactionally."""
    data = request.get_json() or {}
    review_notes = (data.get('notes') or data.get('reason') or '').strip()

    res = ApprovalService.approve_request(
        request_id=request_id,
        reviewer=current_user,
        review_notes=review_notes or None
    )
    return jsonify(res), (200 if res['success'] else res.get('code', 400))


@approvals_bp.route('/<int:request_id>/reject', methods=['POST'])
@company_admin_required
def reject_request(request_id: int):
    """Company Admin rejects the request. Original records stay untouched."""
    data = request.get_json() or {}
    reason = (data.get('notes') or data.get('reason') or '').strip()

    if not reason:
        return jsonify({'error': 'Administrative justification / reason is required for rejection.'}), 400

    res = ApprovalService.reject_request(
        request_id=request_id,
        reviewer=current_user,
        reason=reason
    )
    return jsonify(res), (200 if res['success'] else res.get('code', 400))


@approvals_bp.route('/<int:request_id>/request-changes', methods=['POST'])
@company_admin_required
def return_request(request_id: int):
    """Company Admin returns the request to HR Manager for adjustments."""
    data = request.get_json() or {}
    notes = (data.get('notes') or data.get('reason') or '').strip()

    if not notes:
        return jsonify({'error': 'Specific revision notes are required.'}), 400

    res = ApprovalService.request_changes(
        request_id=request_id,
        reviewer=current_user,
        notes=notes
    )
    return jsonify(res), (200 if res['success'] else res.get('code', 400))


@approvals_bp.route('/stats', methods=['GET'])
@hr_manager_required
def approval_stats():
    """Returns aggregated approval metrics for the company."""
    company_id = current_user.primary_company_id

    pending = ApprovalRequest.query.filter_by(company_id=company_id, status=ApprovalStatus.PENDING.value).count()
    approved = ApprovalRequest.query.filter_by(company_id=company_id, status=ApprovalStatus.APPROVED.value).count()
    rejected = ApprovalRequest.query.filter_by(company_id=company_id, status=ApprovalStatus.REJECTED.value).count()
    changes_requested = ApprovalRequest.query.filter_by(company_id=company_id, status=ApprovalStatus.CHANGES_REQUESTED.value).count()
    total = ApprovalRequest.query.filter_by(company_id=company_id).count()

    my_pending = 0
    if current_user.role == UserRole.HR_MANAGER.value:
        my_pending = ApprovalRequest.query.filter_by(
            company_id=company_id,
            requester_id=current_user.id,
            status=ApprovalStatus.PENDING.value
        ).count()

    stats_dict = {
        'pending': pending,
        'approved': approved,
        'rejected': rejected,
        'changes_requested': changes_requested,
        'total': total,
        'my_pending': my_pending
    }
    return jsonify({
        'stats': stats_dict,
        **stats_dict
    }), 200


@approvals_bp.route('/policies', methods=['GET'])
@hr_manager_required
def get_policies():
    """Lists company approval policy configurations."""
    company_id = current_user.primary_company_id
    default_categories = [c.value for c in ApprovalCategory]

    policies = ApprovalPolicy.query.filter_by(company_id=company_id).all()
    policy_dict = {p.category: p.requires_approval for p in policies}

    # Ensure all default categories are represented
    result = []
    for cat in default_categories:
        req = policy_dict.get(cat, True)  # default True
        result.append({
            'category': cat,
            'label': cat.replace('_', ' ').title(),
            'requires_approval': req
        })

    return jsonify({'policies': result}), 200


@approvals_bp.route('/policies', methods=['PUT'])
@company_admin_required
def update_policies():
    """Updates approval policy toggles for the company (Company Admin only)."""
    company_id = current_user.primary_company_id
    data = request.get_json() or {}
    policies_data = data.get('policies') or []

    for item in policies_data:
        cat = item.get('category')
        req = bool(item.get('requires_approval', True))
        if cat in [c.value for c in ApprovalCategory]:
            policy = ApprovalPolicy.query.filter_by(company_id=company_id, category=cat).first()
            if not policy:
                policy = ApprovalPolicy(
                    company_id=company_id,
                    category=cat,
                    requires_approval=req
                )
                db.session.add(policy)
            else:
                policy.requires_approval = req
                policy.updated_at = datetime.now(timezone.utc)

    db.session.commit()
    return jsonify({'message': 'Approval policies updated successfully.'}), 200

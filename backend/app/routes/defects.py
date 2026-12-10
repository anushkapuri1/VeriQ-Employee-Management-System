from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from flask_login import current_user
from app.models.base import db
from app.models.enums import DefectStatus, DefectSeverity
from app.models.defect import DataDefect, DefectHistory
from app.services.validation_engine import ValidationEngine
from app.services.audit_service import AuditService
from app.utils.decorators import auth_required, hr_manager_required

defects_bp = Blueprint('defects', __name__, url_prefix='/api/defects')

@defects_bp.route('', methods=['GET'])
@auth_required
def get_defects():
    """Lists data defects for the company with search, filtering, and pagination."""
    company_id = current_user.primary_company_id
    page = max(int(request.args.get('page', 1)), 1)
    per_page = min(max(int(request.args.get('per_page', 20)), 1), 100)
    status = request.args.get('status', '').strip()
    severity = request.args.get('severity', '').strip()
    category = request.args.get('category', '').strip()
    search = request.args.get('search', '').strip()

    base_query = DataDefect.query.filter_by(company_id=company_id)

    # Compute overall counts across the company
    counts = {
        'all': base_query.count(),
        'pending_review': base_query.filter(DataDefect.status.ilike('pending_review')).count(),
        'reviewed': base_query.filter(DataDefect.status.ilike('in_progress')).count(),
        'resolved': base_query.filter(DataDefect.status.ilike('resolved')).count(),
        'critical': base_query.filter(DataDefect.severity.ilike('critical')).count(),
        'high': base_query.filter(DataDefect.severity.ilike('high')).count(),
        'medium': base_query.filter(DataDefect.severity.ilike('medium')).count(),
        'low': base_query.filter(DataDefect.severity.ilike('low')).count(),
        'unassigned': base_query.filter(DataDefect.assigned_to_id.is_(None)).count(),
    }

    query = base_query
    if status:
        query = query.filter(DataDefect.status.ilike(status))
    if severity:
        query = query.filter(DataDefect.severity.ilike(severity))
    if category:
        query = query.filter(DataDefect.defect_category.ilike(category))
    if search:
        query = query.join(DataDefect.rule).filter(
            db.or_(
                DataDefect.defect_category.ilike(f"%{search}%"),
                DataDefect.rule.has(name=search)
            )
        )

    total = query.count()
    defects = query.order_by(DataDefect.id.desc()).offset((page - 1) * per_page).limit(per_page).all()
    defect_list = [d.to_dict() for d in defects]

    return jsonify({
        'defects': defect_list,
        'issues': defect_list,
        'counts': counts,
        'total': total,
        'page': page,
        'per_page': per_page
    }), 200


@defects_bp.route('/stats', methods=['GET'])
@auth_required
def get_defect_stats():
    """Returns aggregated defect metrics by status and severity for the company."""
    company_id = current_user.primary_company_id
    base_query = DataDefect.query.filter_by(company_id=company_id)

    total = base_query.count()
    counts = {
        'total_defects': total,
        'all': total,
        'open': base_query.filter(DataDefect.status == DefectStatus.OPEN.value).count(),
        'pending_review': base_query.filter(DataDefect.status == DefectStatus.PENDING_REVIEW.value).count(),
        'in_progress': base_query.filter(DataDefect.status == DefectStatus.IN_PROGRESS.value).count(),
        'resolved': base_query.filter(DataDefect.status == DefectStatus.RESOLVED.value).count(),
        'critical': base_query.filter(DataDefect.severity == DefectSeverity.CRITICAL.value).count(),
        'high': base_query.filter(DataDefect.severity == DefectSeverity.HIGH.value).count(),
        'medium': base_query.filter(DataDefect.severity == DefectSeverity.MEDIUM.value).count(),
        'low': base_query.filter(DataDefect.severity == DefectSeverity.LOW.value).count(),
        'unassigned': base_query.filter(DataDefect.assigned_to_id.is_(None)).count(),
    }
    return jsonify({
        'stats': counts,
        **counts
    }), 200


@defects_bp.route('/<int:defect_id>', methods=['GET'])
@auth_required
def get_defect_details(defect_id: int):
    """Retrieves defect details and its audit history log."""
    company_id = current_user.primary_company_id
    defect = DataDefect.query.filter_by(id=defect_id, company_id=company_id).first()
    if not defect:
        return jsonify({'error': 'Defect not found.'}), 404

    history = defect.history.order_by(DefectHistory.id.desc()).all()
    return jsonify({
        'defect': defect.to_dict(),
        'history': [h.to_dict() for h in history]
    }), 200


@defects_bp.route('/<int:defect_id>/status', methods=['PUT', 'PATCH'])
@hr_manager_required
def update_defect_status(defect_id: int):
    """
    Updates defect status (e.g. Open -> In Progress -> Accepted Exception).
    A defect cannot be marked Resolved without revalidation evidence or authorized exception.
    """
    company_id = current_user.primary_company_id
    defect = DataDefect.query.filter_by(id=defect_id, company_id=company_id).first()
    if not defect:
        return jsonify({'error': 'Defect not found.'}), 404

    data = request.get_json() or {}
    new_status = (data.get('status') or '').strip().lower()
    comment = (data.get('comment') or '').strip()

    allowed_statuses = [s.value for s in DefectStatus]
    if new_status not in allowed_statuses:
        return jsonify({'error': f"Invalid defect status '{new_status}'."}), 400

    # Rule: Direct manual resolution is blocked; require revalidation or accepted exception
    if new_status == DefectStatus.RESOLVED.value and defect.status != DefectStatus.PENDING_REVIEW.value:
        return jsonify({
            'error': 'Defects cannot be directly marked Resolved without automated revalidation. Please use the Revalidate button to verify the underlying fix.'
        }), 400

    old_status = defect.status
    now = datetime.now(timezone.utc)
    defect.status = new_status
    defect.updated_at = now
    if new_status in [DefectStatus.RESOLVED.value, DefectStatus.ACCEPTED_EXCEPTION.value]:
        defect.resolved_at = now

    history = DefectHistory(
        defect_id=defect.id,
        changed_by_id=current_user.id,
        old_status=old_status,
        new_status=new_status,
        comment=comment or f"Status transitioned from {old_status} to {new_status}.",
        created_at=now
    )
    db.session.add(history)
    db.session.commit()

    AuditService.log_event(
        action=f"DEFECT_STATUS_{new_status.upper()}",
        actor=current_user,
        company_id=company_id,
        entity_type="data_defect",
        entity_id=defect.id,
        details={'old_status': old_status, 'new_status': new_status, 'comment': comment}
    )

    return jsonify({
        'message': f"Defect status updated to '{new_status}'.",
        'defect': defect.to_dict()
    }), 200


@defects_bp.route('/<int:defect_id>/revalidate', methods=['POST'])
@hr_manager_required
def revalidate_defect(defect_id: int):
    """
    Executes automated revalidation for the defect against actual PostgreSQL records.
    Only marks resolved if the underlying rule check passes!
    """
    company_id = current_user.primary_company_id
    defect = DataDefect.query.filter_by(id=defect_id, company_id=company_id).first()
    if not defect:
        return jsonify({'error': 'Defect not found.'}), 404

    res = ValidationEngine.revalidate_defect(defect.id, user_id=current_user.id)
    return jsonify(res), (200 if res['success'] else 400)


@defects_bp.route('/<int:defect_id>/assign', methods=['PUT', 'PATCH'])
@hr_manager_required
def assign_defect(defect_id: int):
    """Assigns defect to an authorized user."""
    company_id = current_user.primary_company_id
    defect = DataDefect.query.filter_by(id=defect_id, company_id=company_id).first()
    if not defect:
        return jsonify({'error': 'Defect not found.'}), 404

    data = request.get_json() or {}
    user_id = data.get('assigned_to_id')

    defect.assigned_to_id = user_id
    defect.updated_at = datetime.now(timezone.utc)
    db.session.commit()

    return jsonify({
        'message': 'Defect assigned successfully.',
        'defect': defect.to_dict()
    }), 200

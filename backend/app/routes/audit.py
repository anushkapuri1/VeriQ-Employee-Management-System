from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_login import current_user
from app.models.base import db
from app.models.audit import AuditEvent, AuditSystemHealthEvent
from app.services.audit_service import AuditService
from app.utils.decorators import auth_required, company_admin_required, hr_manager_required

audit_bp = Blueprint('audit', __name__, url_prefix='/api/audit')

@audit_bp.route('', methods=['GET'])
@hr_manager_required
def get_audit_trail():
    """
    Searchable, filterable audit event trail.
    Enforces tenant isolation by company_id.
    """
    company_id = current_user.primary_company_id
    page = max(int(request.args.get('page', 1)), 1)
    per_page = min(max(int(request.args.get('per_page', 20)), 1), 100)
    
    search = request.args.get('search', '').strip()
    action_filter = request.args.get('action', '').strip()
    outcome_filter = request.args.get('result', '').strip() or request.args.get('outcome', '').strip()
    failure_stage_filter = request.args.get('failure_stage', '').strip()
    actor_role_filter = request.args.get('actor_role', '').strip()
    entity_filter = request.args.get('entity_id', '').strip() or request.args.get('entity_type', '').strip()
    correlation_filter = request.args.get('correlation_id', '').strip()
    start_date_str = request.args.get('date_from') or request.args.get('start_date')
    end_date_str = request.args.get('date_to') or request.args.get('end_date')

    query = AuditEvent.query.filter_by(company_id=company_id)

    if search:
        query = query.filter(
            db.or_(
                AuditEvent.action.ilike(f"%{search}%"),
                AuditEvent.entity_type.ilike(f"%{search}%"),
                AuditEvent.error_category.ilike(f"%{search}%"),
                AuditEvent.request_id.ilike(f"%{search}%"),
                db.cast(AuditEvent.details_json, db.String).ilike(f"%{search}%")
            )
        )
    if action_filter:
        query = query.filter(AuditEvent.action.ilike(f"%{action_filter}%"))
    if outcome_filter:
        query = query.filter(AuditEvent.outcome.ilike(f"%{outcome_filter}%"))
    if failure_stage_filter:
        query = query.filter(AuditEvent.error_category.ilike(f"%{failure_stage_filter}%"))
    if actor_role_filter:
        query = query.filter(AuditEvent.actor_role.ilike(f"%{actor_role_filter}%"))
    if entity_filter:
        query = query.filter(
            db.or_(
                AuditEvent.entity_type.ilike(f"%{entity_filter}%"),
                db.cast(AuditEvent.entity_id, db.String).ilike(f"%{entity_filter}%")
            )
        )
    if correlation_filter:
        query = query.filter(AuditEvent.request_id.ilike(f"%{correlation_filter}%"))

    if start_date_str:
        try:
            start_dt = datetime.strptime(start_date_str, '%Y-%m-%d')
            query = query.filter(AuditEvent.created_at >= start_dt)
        except ValueError:
            pass

    if end_date_str:
        try:
            end_dt = datetime.strptime(end_date_str, '%Y-%m-%d')
            query = query.filter(AuditEvent.created_at <= end_dt)
        except ValueError:
            pass

    total = query.count()
    events = query.order_by(AuditEvent.id.desc()).offset((page - 1) * per_page).limit(per_page).all()
    logs_data = [e.to_dict() for e in events]
    pages = max((total + per_page - 1) // per_page, 1)

    return jsonify({
        'events': logs_data,
        'logs': logs_data,
        'total': total,
        'pages': pages,
        'page': page,
        'per_page': per_page
    }), 200


@audit_bp.route('/health', methods=['GET'])
@auth_required
def get_audit_health():
    """Returns live audit subsystem health and outbox fallback status."""
    health = AuditService.get_system_health(current_user.primary_company_id)
    return jsonify(health), 200


@audit_bp.route('/client-event', methods=['POST'])
@auth_required
def log_client_event():
    """
    Records a client-side validation failure, rejected submission, or frontend error event
    into the immutable audit trail.
    Ensures that validation errors, rejected submissions, and blocked actions are preserved for forensic review.
    """
    data = request.get_json() or {}
    company_id = current_user.primary_company_id

    action = (data.get('action') or 'FORM_VALIDATION_BLOCKED').strip()
    entity_type = (data.get('entity_type') or 'employee').strip()
    entity_id = data.get('entity_id')
    try:
        if entity_id is not None:
            entity_id = int(entity_id)
    except (ValueError, TypeError):
        entity_id = None

    outcome = (data.get('outcome') or data.get('result') or 'FAILURE').upper()
    if outcome not in ['SUCCESS', 'FAILURE', 'REJECTED', 'DENIED', 'PENDING', 'TIMED_OUT']:
        outcome = 'FAILURE'

    error_category = (data.get('error_category') or data.get('failure_stage') or 'validation').strip()
    failure_stage = (data.get('failure_stage') or error_category or 'validation').strip().lower()
    
    details = {
        'failure_stage': failure_stage,
        'failure_reason': data.get('failure_reason') or data.get('reason'),
        'description': data.get('description') or f"Form validation failed on {entity_type}: {data.get('failure_reason') or action}",
        'status_code': data.get('status_code', 400),
        'errors': data.get('errors'),
        'new_values': data.get('new_values'),
        'user_agent': request.headers.get('User-Agent')
    }

    event = AuditService.log_event(
        action=action,
        actor=current_user,
        company_id=company_id,
        entity_type=entity_type,
        entity_id=entity_id,
        outcome=outcome,
        error_category=error_category,
        details=details
    )

    return jsonify({
        'status': 'logged',
        'event': event.to_dict() if event else None
    }), 201


@audit_bp.route('/replay', methods=['POST'])
@company_admin_required
def replay_audit_fallback():
    """Replays queued fallback events from JSONL outbox back into PostgreSQL."""
    result = AuditService.replay_fallback_queue()
    health = AuditService.get_system_health(current_user.primary_company_id)
    return jsonify({
        'message': f"Replayed {result['replayed']} fallback audit events into database.",
        'result': result,
        'health': health
    }), 200

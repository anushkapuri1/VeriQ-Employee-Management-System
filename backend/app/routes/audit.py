from flask import Blueprint, request, jsonify
from flask_login import login_required
from sqlalchemy import or_
from app.models.audit_log import AuditLog

audit_bp = Blueprint('audit', __name__)

@audit_bp.route('/logs', methods=['GET'])
@login_required
def get_logs():
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 25, type=int)
    action = request.args.get('action', '').strip()
    entity_id = request.args.get('entity_id', '').strip()
    user_email = request.args.get('user_email', '').strip()
    date_from = request.args.get('date_from', '').strip()
    date_to = request.args.get('date_to', '').strip()

    query = AuditLog.query

    if action:
        query = query.filter_by(action=action)

    if entity_id:
        query = query.filter(AuditLog.entity_id.ilike(f'%{entity_id}%'))

    if user_email:
        query = query.filter(AuditLog.user_email.ilike(f'%{user_email}%'))

    if date_from:
        query = query.filter(AuditLog.timestamp >= f'{date_from} 00:00:00')

    if date_to:
        query = query.filter(AuditLog.timestamp <= f'{date_to} 23:59:59')

    query = query.order_by(AuditLog.timestamp.desc())
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    return jsonify({
        'logs': [log.to_dict() for log in pagination.items],
        'total': pagination.total,
        'pages': pagination.pages,
        'page': page,
        'per_page': per_page
    })

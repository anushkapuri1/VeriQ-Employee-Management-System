from flask import Blueprint, jsonify
from flask_login import login_required
from sqlalchemy import func
from app import db
from app.models.employee import Employee
from app.models.department import Department
from app.models.audit_log import AuditLog
from app.models.data_quality import DataQualityIssue, ValidationEvent
from app.services.quality_service import calculate_quality_scores

reports_bp = Blueprint('reports', __name__)

@reports_bp.route('/summary', methods=['GET'])
@login_required
def summary():
    total_emp = Employee.query.count()
    active_emp = Employee.query.filter_by(status='Active').count()
    inactive_emp = Employee.query.filter_by(status='Inactive').count()
    on_leave_emp = Employee.query.filter_by(status='On Leave').count()
    terminated_emp = Employee.query.filter_by(status='Terminated').count()

    scores = calculate_quality_scores()
    errors_prevented = ValidationEvent.query.filter_by(result='fail').count()

    return jsonify({
        'total_employees': total_emp,
        'active_employees': active_emp,
        'inactive_employees': inactive_emp,
        'on_leave_employees': on_leave_emp,
        'terminated_employees': terminated_emp,
        'complete_records': scores['complete_records'],
        'incomplete_records': scores['incomplete_records'],
        'validation_errors_prevented': errors_prevented,
        'quality_score': scores['overall'],
        'quality_scores': scores
    })

@reports_bp.route('/department-distribution', methods=['GET'])
@login_required
def dept_distribution():
    rows = db.session.query(
        Department.name,
        Department.code,
        func.count(Employee.id)
    ).join(Employee, Employee.department_id == Department.id, isouter=True)\
     .filter(Department.is_active == True)\
     .group_by(Department.id, Department.name, Department.code)\
     .order_by(func.count(Employee.id).desc()).all()

    return jsonify({
        'distribution': [
            {'name': r[0], 'code': r[1] or '', 'count': r[2]}
            for r in rows
        ]
    })

@reports_bp.route('/quality-analysis', methods=['GET'])
@login_required
def quality_analysis():
    scores = calculate_quality_scores()

    issues_by_category = db.session.query(
        DataQualityIssue.category,
        func.count(DataQualityIssue.id)
    ).group_by(DataQualityIssue.category)\
     .order_by(func.count(DataQualityIssue.id).desc()).all()

    issues_by_severity = db.session.query(
        DataQualityIssue.severity,
        func.count(DataQualityIssue.id)
    ).group_by(DataQualityIssue.severity).all()

    return jsonify({
        'scores': scores,
        'issues_by_category': [{'category': r[0], 'count': r[1]} for r in issues_by_category],
        'issues_by_severity': [{'severity': r[0], 'count': r[1]} for r in issues_by_severity]
    })

@reports_bp.route('/audit-activity', methods=['GET'])
@login_required
def audit_activity():
    action_counts = db.session.query(
        AuditLog.action,
        func.count(AuditLog.id)
    ).group_by(AuditLog.action).all()

    recent_logs = AuditLog.query.order_by(AuditLog.timestamp.desc()).limit(15).all()

    return jsonify({
        'by_action': [{'action': r[0], 'count': r[1]} for r in action_counts],
        'recent': [log.to_dict() for log in recent_logs]
    })

from flask import Blueprint, request, jsonify
from flask_login import current_user
from app.models.base import db
from app.models.department import Department
from app.services.audit_service import AuditService
from app.utils.decorators import auth_required, hr_manager_required

departments_bp = Blueprint('departments', __name__, url_prefix='/api/departments')

@departments_bp.route('', methods=['GET'])
@auth_required
def get_departments():
    """Lists departments for the current company."""
    company_id = current_user.primary_company_id
    search = request.args.get('search', '').strip()

    query = Department.query.filter_by(company_id=company_id)
    if search:
        query = query.filter(
            db.or_(
                Department.name.ilike(f"%{search}%"),
                Department.code.ilike(f"%{search}%")
            )
        )

    departments = query.order_by(Department.name.asc()).all()
    return jsonify({'departments': [d.to_dict() for d in departments]}), 200


@departments_bp.route('', methods=['POST'])
@hr_manager_required
def create_department():
    """Creates a department within the company."""
    data = request.get_json() or {}
    company_id = current_user.primary_company_id

    name = (data.get('name') or '').strip()
    code = (data.get('code') or '').strip().upper()
    description = (data.get('description') or '').strip()

    def _log_dept_block(reason):
        AuditService.log_event(
            action="DEPARTMENT_CREATE_BLOCKED",
            actor=current_user,
            company_id=company_id,
            entity_type="department",
            outcome="FAILURE",
            error_category="validation",
            details={'failure_stage': 'validation', 'failure_reason': reason, 'description': f"Department creation blocked: {reason}"}
        )

    if not name or not code:
        _log_dept_block('Department name and unique code are required.')
        return jsonify({'error': 'Department name and unique code are required.'}), 400

    if Department.query.filter_by(company_id=company_id, name=name).first():
        err_msg = f"Department '{name}' already exists in your company."
        _log_dept_block(err_msg)
        return jsonify({'error': err_msg}), 409

    if Department.query.filter_by(company_id=company_id, code=code).first():
        err_msg = f"Department code '{code}' is already in use."
        _log_dept_block(err_msg)
        return jsonify({'error': err_msg}), 409

    dept = Department(
        company_id=company_id,
        name=name,
        code=code,
        description=description or None
    )
    db.session.add(dept)
    db.session.commit()

    AuditService.log_event(
        action="DEPARTMENT_CREATED",
        actor=current_user,
        company_id=company_id,
        entity_type="department",
        entity_id=dept.id,
        details={'name': name, 'code': code}
    )

    return jsonify({
        'message': f"Department '{name}' created.",
        'department': dept.to_dict()
    }), 201


@departments_bp.route('/<int:dept_id>', methods=['PUT', 'PATCH'])
@hr_manager_required
def update_department(dept_id: int):
    """Updates department name, code, or description."""
    company_id = current_user.primary_company_id
    dept = Department.query.filter_by(id=dept_id, company_id=company_id).first()
    if not dept:
        return jsonify({'error': 'Department not found.'}), 404

    data = request.get_json() or {}
    if 'name' in data:
        name = (data['name'] or '').strip()
        if not name: return jsonify({'error': 'Name cannot be empty.'}), 400
        if name != dept.name:
            if Department.query.filter_by(company_id=company_id, name=name).first():
                return jsonify({'error': f"Department '{name}' already exists."}), 409
            dept.name = name

    if 'code' in data:
        code = (data['code'] or '').strip().upper()
        if not code: return jsonify({'error': 'Code cannot be empty.'}), 400
        if code != dept.code:
            if Department.query.filter_by(company_id=company_id, code=code).first():
                return jsonify({'error': f"Code '{code}' is already taken."}), 409
            dept.code = code

    if 'description' in data:
        dept.description = (data['description'] or '').strip() or None

    db.session.commit()

    AuditService.log_event(
        action="DEPARTMENT_UPDATED",
        actor=current_user,
        company_id=company_id,
        entity_type="department",
        entity_id=dept.id,
        details={'name': dept.name, 'code': dept.code}
    )

    return jsonify({
        'message': 'Department updated.',
        'department': dept.to_dict()
    }), 200


@departments_bp.route('/<int:dept_id>', methods=['DELETE'])
@hr_manager_required
def delete_department(dept_id: int):
    """Deletes department if no employees are assigned."""
    company_id = current_user.primary_company_id
    dept = Department.query.filter_by(id=dept_id, company_id=company_id).first()
    if not dept:
        return jsonify({'error': 'Department not found.'}), 404

    if dept.employees.count() > 0:
        return jsonify({'error': f"Cannot delete department '{dept.name}' because {dept.employees.count()} employee(s) are assigned to it. Reassign them first."}), 400

    name = dept.name
    db.session.delete(dept)
    db.session.commit()

    AuditService.log_event(
        action="DEPARTMENT_DELETED",
        actor=current_user,
        company_id=company_id,
        entity_type="department",
        entity_id=dept_id,
        details={'name': name}
    )

    return jsonify({'message': f"Department '{name}' deleted."}), 200

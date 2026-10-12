from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from app import db
from app.models.department import Department
from app.services.audit_service import log_event
from app.utils.auth_decorators import roles_required

departments_bp = Blueprint('departments', __name__)

@departments_bp.route('', methods=['GET'])
@login_required
def list_departments():
    depts = Department.query.filter_by(is_active=True).order_by(Department.name.asc()).all()
    return jsonify({'departments': [d.to_dict() for d in depts]})

@departments_bp.route('', methods=['POST'])
@roles_required('admin')
def create_department():
    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    code = (data.get('code') or '').strip().upper()

    if not name:
        return jsonify({'error': 'Department name is required'}), 422

    if Department.query.filter_by(name=name).first():
        return jsonify({'error': f"Department '{name}' already exists"}), 422

    if code and Department.query.filter_by(code=code).first():
        return jsonify({'error': f"Department code '{code}' is already assigned"}), 422

    dept = Department(name=name, code=code or None, is_active=True)
    db.session.add(dept)
    db.session.flush()

    user_email = current_user.email if hasattr(current_user, 'email') else 'system@veriq.local'
    user_id = current_user.id if hasattr(current_user, 'id') else None

    log_event(
        user_email=user_email,
        user_id=user_id,
        action='CREATE',
        entity_type='Department',
        entity_id=str(dept.id),
        description=f"Created department '{dept.name}' ({dept.code or 'No code'})",
        new_values=dept.to_dict()
    )
    db.session.commit()

    return jsonify({
        'department': dept.to_dict(),
        'message': f"Department '{dept.name}' created successfully"
    }), 201

@departments_bp.route('/<int:dept_id>', methods=['PUT'])
@roles_required('admin')
def update_department(dept_id):
    dept = db.session.get(Department, dept_id)
    if not dept:
        return jsonify({'error': 'Department not found'}), 404

    data = request.get_json() or {}
    name = (data.get('name') or dept.name).strip()
    code = (data.get('code') or dept.code or '').strip().upper() or None

    if not name:
        return jsonify({'error': 'Department name cannot be empty'}), 422

    existing = Department.query.filter_by(name=name).first()
    if existing and existing.id != dept_id:
        return jsonify({'error': f"Department name '{name}' is already taken"}), 422

    if code:
        existing_code = Department.query.filter_by(code=code).first()
        if existing_code and existing_code.id != dept_id:
            return jsonify({'error': f"Department code '{code}' is already in use"}), 422

    previous_values = dept.to_dict()
    dept.name = name
    dept.code = code

    user_email = current_user.email if hasattr(current_user, 'email') else 'system@veriq.local'
    user_id = current_user.id if hasattr(current_user, 'id') else None

    log_event(
        user_email=user_email,
        user_id=user_id,
        action='UPDATE',
        entity_type='Department',
        entity_id=str(dept.id),
        description=f"Updated department #{dept.id} to '{dept.name}'",
        previous_values=previous_values,
        new_values=dept.to_dict()
    )
    db.session.commit()

    return jsonify({
        'department': dept.to_dict(),
        'message': 'Department updated successfully'
    })

@departments_bp.route('/<int:dept_id>', methods=['DELETE'])
@roles_required('admin')
def delete_department(dept_id):
    dept = db.session.get(Department, dept_id)
    if not dept:
        return jsonify({'error': 'Department not found'}), 404

    if dept.employees.count() > 0:
        return jsonify({'error': 'Cannot delete department with assigned employees. Reassign employees first.'}), 422

    dept.is_active = False

    user_email = current_user.email if hasattr(current_user, 'email') else 'system@veriq.local'
    user_id = current_user.id if hasattr(current_user, 'id') else None

    log_event(
        user_email=user_email,
        user_id=user_id,
        action='DELETE',
        entity_type='Department',
        entity_id=str(dept.id),
        description=f"Deactivated department '{dept.name}'",
        previous_values=dept.to_dict()
    )
    db.session.commit()

    return jsonify({'message': f"Department '{dept.name}' deactivated successfully"})

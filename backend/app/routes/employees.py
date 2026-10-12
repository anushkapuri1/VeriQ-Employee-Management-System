from datetime import datetime, timezone
from datetime import date as date_type
from flask import Blueprint, request, jsonify, Response
from flask_login import login_required, current_user
from sqlalchemy import or_
from app import db
from app.models.employee import Employee
from app.models.department import Department
from app.services.validation import validate_employee_data
from app.services.audit_service import log_event
from app.services.quality_service import run_quality_scan
from app.utils.csv_helper import employees_to_csv, parse_csv_employees
from app.utils.auth_decorators import roles_required

employees_bp = Blueprint('employees', __name__)

def generate_employee_id() -> str:
    """Generate deterministic sequential employee ID in VRQ-XXXXX format."""
    last_emp = Employee.query.order_by(Employee.id.desc()).first()
    next_num = (last_emp.id + 1) if last_emp else 1
    return f'VRQ-{next_num:05d}'

@employees_bp.route('', methods=['GET'])
@login_required
def list_employees():
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 10, type=int)
    search = request.args.get('search', '').strip()
    dept_id = request.args.get('department_id', type=int)
    status = request.args.get('status', '').strip()
    sort_by = request.args.get('sort_by', 'created_at').strip()
    sort_dir = request.args.get('sort_dir', 'desc').strip()

    query = Employee.query

    if search:
        search_filter = f'%{search}%'
        query = query.filter(
            or_(
                Employee.full_name.ilike(search_filter),
                Employee.email.ilike(search_filter),
                Employee.employee_id.ilike(search_filter),
                Employee.designation.ilike(search_filter)
            )
        )

    if dept_id:
        query = query.filter(Employee.department_id == dept_id)

    if status:
        query = query.filter(Employee.status == status)

    # Sorting
    sort_column = getattr(Employee, sort_by, Employee.created_at)
    if sort_dir.lower() == 'asc':
        query = query.order_by(sort_column.asc())
    else:
        query = query.order_by(sort_column.desc())

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    return jsonify({
        'employees': [emp.to_dict() for emp in pagination.items],
        'total': pagination.total,
        'pages': pagination.pages,
        'page': page,
        'per_page': per_page
    })

@employees_bp.route('', methods=['POST'])
@roles_required('admin', 'quality_manager')
def create_employee():
    data = request.get_json() or {}
    validation = validate_employee_data(data)
    if validation['errors']:
        return jsonify({'errors': validation['errors']}), 422

    normalized = validation['normalized']

    # Ensure email is unique
    existing = Employee.query.filter_by(email=normalized['email']).first()
    if existing:
        return jsonify({'errors': {'email': f"Email '{normalized['email']}' is already registered to another employee"}}), 422

    # Verify department exists
    dept = db.session.get(Department, normalized['department_id'])
    if not dept:
        return jsonify({'errors': {'department_id': 'Selected department does not exist'}}), 422

    emp = Employee(
        employee_id=generate_employee_id(),
        full_name=normalized['full_name'],
        email=normalized['email'],
        phone=normalized['phone'],
        department_id=normalized['department_id'],
        designation=normalized['designation'],
        joining_date=date_type.fromisoformat(normalized['joining_date']),
        salary=normalized['salary'],
        status=normalized['status'],
    )
    db.session.add(emp)
    db.session.flush()

    user_email = current_user.email if hasattr(current_user, 'email') else 'system@veriq.local'
    user_id = current_user.id if hasattr(current_user, 'id') else None

    log_event(
        user_email=user_email,
        user_id=user_id,
        action='CREATE',
        entity_type='Employee',
        entity_id=emp.employee_id,
        description=f"Created employee record for {emp.full_name} ({emp.employee_id})",
        new_values=emp.to_dict()
    )
    db.session.commit()

    # Recalculate / scan data quality issues
    try:
        run_quality_scan()
    except Exception:
        pass

    return jsonify({
        'employee': emp.to_dict(),
        'message': f"Employee {emp.full_name} ({emp.employee_id}) created successfully"
    }), 201

@employees_bp.route('/<int:emp_id>', methods=['GET'])
@login_required
def get_employee(emp_id):
    emp = db.session.get(Employee, emp_id)
    if not emp:
        return jsonify({'error': 'Employee record not found'}), 404
    return jsonify({'employee': emp.to_dict()})

@employees_bp.route('/<int:emp_id>', methods=['PUT'])
@roles_required('admin', 'quality_manager')
def update_employee(emp_id):
    emp = db.session.get(Employee, emp_id)
    if not emp:
        return jsonify({'error': 'Employee record not found'}), 404

    data = request.get_json() or {}
    validation = validate_employee_data(data)
    if validation['errors']:
        return jsonify({'errors': validation['errors']}), 422

    normalized = validation['normalized']

    # Unique email check excluding self
    existing = Employee.query.filter_by(email=normalized['email']).first()
    if existing and existing.id != emp_id:
        return jsonify({'errors': {'email': f"Email '{normalized['email']}' is already used by another employee"}}), 422

    # Verify department
    dept = db.session.get(Department, normalized['department_id'])
    if not dept:
        return jsonify({'errors': {'department_id': 'Selected department does not exist'}}), 422

    previous_state = emp.to_dict()

    emp.full_name = normalized['full_name']
    emp.email = normalized['email']
    emp.phone = normalized['phone']
    emp.department_id = normalized['department_id']
    emp.designation = normalized['designation']
    emp.joining_date = date_type.fromisoformat(normalized['joining_date'])
    emp.salary = normalized['salary']
    emp.status = normalized['status']
    emp.updated_at = datetime.now(timezone.utc)

    user_email = current_user.email if hasattr(current_user, 'email') else 'system@veriq.local'
    user_id = current_user.id if hasattr(current_user, 'id') else None

    log_event(
        user_email=user_email,
        user_id=user_id,
        action='UPDATE',
        entity_type='Employee',
        entity_id=emp.employee_id,
        description=f"Updated employee record for {emp.full_name} ({emp.employee_id})",
        previous_values=previous_state,
        new_values=emp.to_dict()
    )
    db.session.commit()

    try:
        run_quality_scan()
    except Exception:
        pass

    return jsonify({
        'employee': emp.to_dict(),
        'message': f"Employee {emp.full_name} updated successfully"
    })

@employees_bp.route('/<int:emp_id>', methods=['DELETE'])
@roles_required('admin')
def delete_employee(emp_id):
    emp = db.session.get(Employee, emp_id)
    if not emp:
        return jsonify({'error': 'Employee record not found'}), 404

    previous_state = emp.to_dict()
    emp_code = emp.employee_id
    emp_name = emp.full_name

    user_email = current_user.email if hasattr(current_user, 'email') else 'system@veriq.local'
    user_id = current_user.id if hasattr(current_user, 'id') else None

    log_event(
        user_email=user_email,
        user_id=user_id,
        action='DELETE',
        entity_type='Employee',
        entity_id=emp_code,
        description=f"Deleted employee record for {emp_name} ({emp_code})",
        previous_values=previous_state
    )
    db.session.delete(emp)
    db.session.commit()

    try:
        run_quality_scan()
    except Exception:
        pass

    return jsonify({'message': f"Employee {emp_name} deleted successfully"})

@employees_bp.route('/export', methods=['GET'])
@login_required
def export_employees():
    employees = Employee.query.order_by(Employee.id.asc()).all()
    csv_data = employees_to_csv([emp.to_dict() for emp in employees])
    return Response(
        csv_data,
        mimetype='text/csv',
        headers={'Content-Disposition': 'attachment; filename=veriq_employees_export.csv'}
    )

@employees_bp.route('/import', methods=['POST'])
@roles_required('admin', 'quality_manager')
def import_employees():
    if 'file' not in request.files:
        return jsonify({'error': 'No file was provided in the upload'}), 400

    file = request.files['file']
    if not file.filename.endswith('.csv'):
        return jsonify({'error': 'Uploaded file must be a CSV file'}), 400

    try:
        content = file.read().decode('utf-8')
    except UnicodeDecodeError:
        return jsonify({'error': 'File must be UTF-8 encoded text'}), 400

    valid_rows, parsing_errors = parse_csv_employees(content)
    imported_count = 0
    all_errors = list(parsing_errors)

    for row in valid_rows:
        dept = Department.query.filter_by(name=row['department_name']).first()
        if not dept:
            all_errors.append({
                'row': '?',
                'errors': [f"Department '{row['department_name']}' does not exist"],
                'data': row
            })
            continue

        if Employee.query.filter_by(email=row['email']).first():
            all_errors.append({
                'row': '?',
                'errors': [f"Email '{row['email']}' already exists"],
                'data': row
            })
            continue

        row_data = {
            'full_name': row['full_name'],
            'email': row['email'],
            'phone': row['phone'],
            'department_id': dept.id,
            'designation': row['designation'],
            'joining_date': row['joining_date'],
            'salary': row['salary'],
            'status': row['status']
        }
        validation = validate_employee_data(row_data)
        if validation['errors']:
            all_errors.append({
                'row': '?',
                'errors': list(validation['errors'].values()),
                'data': row
            })
            continue

        norm = validation['normalized']
        new_emp = Employee(
            employee_id=generate_employee_id(),
            full_name=norm['full_name'],
            email=norm['email'],
            phone=norm['phone'],
            department_id=norm['department_id'],
            designation=norm['designation'],
            joining_date=date_type.fromisoformat(norm['joining_date']),
            salary=norm['salary'],
            status=norm['status']
        )
        db.session.add(new_emp)
        db.session.flush()
        imported_count += 1

    user_email = current_user.email if hasattr(current_user, 'email') else 'system@veriq.local'
    user_id = current_user.id if hasattr(current_user, 'id') else None

    log_event(
        user_email=user_email,
        user_id=user_id,
        action='IMPORT',
        entity_type='Employee',
        description=f"CSV Batch Import: {imported_count} imported successfully, {len(all_errors)} failed",
        new_values={'imported': imported_count, 'errors_count': len(all_errors)}
    )
    db.session.commit()

    try:
        run_quality_scan()
    except Exception:
        pass

    return jsonify({
        'imported': imported_count,
        'errors': all_errors,
        'message': f"Import finished: {imported_count} imported, {len(all_errors)} error(s) prevented"
    })

import csv
import io
import os
import secrets
from datetime import datetime, date, timezone
from decimal import Decimal
from flask import Blueprint, request, jsonify, Response, current_app, send_file
from flask_login import current_user
from werkzeug.utils import secure_filename
from app.models.base import db
from app.models.enums import UserRole, EmploymentStatus, DefectStatus, AuditOutcome, ApprovalCategory
from app.models.employee import Employee
from app.models.financial import EmployeeBankDetail, EmployeeSalaryRecord
from app.models.department import Department
from app.models.industry import CompanyLocation
from app.models.workforce_ops import EmployeeDocument
from app.models.defect import DataDefect
from app.models.audit import AuditEvent
from app.services.audit_service import AuditService
from app.services.phone_service import PhoneService
from app.services.approval_service import ApprovalService
from app.utils.decorators import auth_required, hr_manager_required
from app.utils.sanitization import normalize_email, sanitize_csv_cell

ALLOWED_DOC_EXTENSIONS = {'pdf', 'png', 'jpg', 'jpeg', 'doc', 'docx', 'txt'}
MAX_DOC_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB

employees_bp = Blueprint('employees', __name__, url_prefix='/api/employees')


def _is_own_employee(emp: Employee) -> bool:
    return bool(
        emp and (
            emp.user_id == current_user.id or
            (emp.email and current_user.email and emp.email.lower() == current_user.email.lower())
        )
    )


def _can_read_employee_financial(emp: Employee) -> bool:
    if not emp or current_user.role == UserRole.SUPER_ADMIN.value:
        return False
    if _is_own_employee(emp):
        return True
    if current_user.role == UserRole.EMPLOYEE.value:
        return False
    return current_user.has_permission('employee.salary.read')


def compute_employee_trust_profile(emp, include_financial: bool = False):
    """Calculates comprehensive ISO-8000 data trust profile for an employee."""
    defects = DataDefect.query.filter_by(company_id=emp.company_id, entity_type='employee', entity_id=emp.id).filter(
        DataDefect.status.in_([DefectStatus.OPEN.value, DefectStatus.IN_PROGRESS.value, DefectStatus.PENDING_REVIEW.value])
    ).all()
    defect_list = [d.to_dict() for d in defects]

    fields = [
        {
            'name': 'Employee ID',
            'value': emp.employee_id_number,
            'status': 'Validated' if emp.employee_id_number else 'Missing',
            'last_verified': emp.updated_at.isoformat() if emp.updated_at else None,
            'source': 'HR System'
        },
        {
            'name': 'Full Name',
            'value': emp.full_name,
            'status': 'Validated' if emp.full_name and len(emp.full_name) > 2 else 'Missing',
            'last_verified': emp.updated_at.isoformat() if emp.updated_at else None,
            'source': 'Official Records'
        },
        {
            'name': 'Work Email',
            'value': emp.email,
            'status': 'Validated' if (emp.email and '@' in emp.email) else 'Invalid',
            'last_verified': emp.updated_at.isoformat() if emp.updated_at else None,
            'source': 'Identity Directory'
        },
        {
            'name': 'Phone Number',
            'value': emp.phone or 'Not Provided',
            'status': 'Validated' if (emp.phone and len(emp.phone) >= 7) else ('Missing' if not emp.phone else 'Invalid'),
            'last_verified': emp.updated_at.isoformat() if emp.updated_at else None,
            'source': 'Self-Reported'
        },
        {
            'name': 'Department',
            'value': emp.department.name if emp.department else 'Unassigned',
            'status': 'Validated' if emp.department else 'Missing',
            'last_verified': emp.updated_at.isoformat() if emp.updated_at else None,
            'source': 'Org Chart'
        },
        {
            'name': 'Base Salary',
            'value': f"{emp.currency} {float(emp.base_salary):,.2f}" if include_financial else 'Protected / Restricted',
            'status': 'Validated' if emp.base_salary and emp.base_salary > 0 else 'Missing',
            'last_verified': emp.updated_at.isoformat() if emp.updated_at else None,
            'source': 'Payroll Engine'
        },
        {
            'name': 'Joining Date',
            'value': emp.joining_date.isoformat() if emp.joining_date else 'Not set',
            'status': 'Validated' if emp.joining_date else 'Missing',
            'last_verified': emp.updated_at.isoformat() if emp.updated_at else None,
            'source': 'Employment Contract'
        }
    ]

    valid_fields = sum(1 for f in fields if f['status'] == 'Validated')
    base_score = int((valid_fields / len(fields)) * 100)
    penalty = min(len(defect_list) * 15, 60)
    trust_score = max(20, base_score - penalty)

    audit_events = AuditEvent.query.filter_by(company_id=emp.company_id).filter(
        db.or_(
            AuditEvent.entity_id == emp.id,
            db.cast(AuditEvent.details_json, db.String).ilike(f"%{emp.email}%")
        )
    ).order_by(AuditEvent.id.desc()).limit(10).all()
    timeline = [
        {
            'id': a.id,
            'action': a.action,
            'description': a.to_dict().get('description'),
            'timestamp': a.created_at.isoformat() if a.created_at else None,
            'actor': a.actor.full_name if a.actor else 'System'
        }
        for a in audit_events
    ]

    return {
        'employee_id': emp.id,
        'employee_id_number': emp.employee_id_number,
        'full_name': emp.full_name,
        'email': emp.email,
        'trust_score': trust_score,
        'metrics': {
            'completeness': int((valid_fields / len(fields)) * 100),
            'validity': max(40, 100 - len(defect_list) * 20),
            'uniqueness': 100,
            'consistency': 95 if emp.department else 60
        },
        'fields': fields,
        'active_defects': defect_list,
        'defects': defect_list,
        'change_timeline': timeline,
        'timeline': timeline
    }

@employees_bp.route('/me', methods=['GET'])
@auth_required
def get_my_profile():
    """Retrieves currently logged-in user's employee profile."""
    company_id = current_user.primary_company_id
    emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
    if not emp:
        emp = Employee.query.filter_by(company_id=company_id, email=current_user.email).first()
    if not emp:
        return jsonify({'error': 'Employee profile not found.', 'employee': None, 'employees': []}), 404
    emp_dict = emp.to_dict(include_financial=True)
    return jsonify({'employee': emp_dict, 'employees': [emp_dict]}), 200

@employees_bp.route('/me/trust-profile', methods=['GET'])
@auth_required
def get_my_trust_profile():
    """Retrieves logged-in employee's trust profile."""
    company_id = current_user.primary_company_id
    emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
    if not emp:
        emp = Employee.query.filter_by(company_id=company_id, email=current_user.email).first()
    if not emp:
        return jsonify({'error': 'Employee profile not found.'}), 404
    return jsonify(compute_employee_trust_profile(emp, include_financial=True)), 200

@employees_bp.route('/<int:emp_id>/trust-profile', methods=['GET'])
@auth_required
def get_employee_trust_profile(emp_id: int):
    """Retrieves an employee's trust profile with role permission check."""
    company_id = current_user.primary_company_id
    emp = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not emp:
        return jsonify({'error': 'Employee not found.'}), 404
    if current_user.role == UserRole.EMPLOYEE.value and not _is_own_employee(emp):
        return jsonify({'error': 'Access denied.'}), 403
    return jsonify(compute_employee_trust_profile(emp, include_financial=_can_read_employee_financial(emp))), 200

@employees_bp.route('', methods=['GET'])
@auth_required
def get_employees():
    """
    Search, filter, sort, and paginate employees for current user's company.
    Enforces tenant isolation and role/financial restrictions:
    - Employee: strictly views own record only.
    - Non-financial roles (HR, Company Admin without salary grant): salary omitted/restricted.
    - Accountant / authorized financial roles: permitted compensation visible.
    """
    if current_user.role == UserRole.SUPER_ADMIN.value:
        return jsonify({'error': 'Tenant workspace permission required (Super Admin blocked by Privacy Shield).'}), 403

    company_id = current_user.primary_company_id

    # Employee role restriction
    if current_user.role == UserRole.EMPLOYEE.value:
        emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
        if not emp:
            emp = Employee.query.filter_by(company_id=company_id, email=current_user.email).first()
        emp_dict = emp.to_dict(include_financial=True) if emp else None
        return jsonify({
            'employees': [emp_dict] if emp_dict else [],
            'employee': emp_dict,
            'total': 1 if emp_dict else 0,
            'page': 1,
            'per_page': 1
        }), 200

    if not (current_user.has_permission('employees.view') or current_user.has_permission('employee.personal.read')):
        return jsonify({'error': 'Permission denied: employees.view required.'}), 403

    # Query params for Admin & HR
    page = max(int(request.args.get('page', 1)), 1)
    per_page = min(max(int(request.args.get('per_page', 10)), 1), 100)
    search = request.args.get('search', '').strip()
    department_id = request.args.get('department_id')
    status = request.args.get('status', '').strip()
    sort_by = request.args.get('sort_by', 'id')
    sort_dir = request.args.get('sort_dir', 'desc').lower()

    include_archived = request.args.get('include_archived', 'false').lower() == 'true'
    location_id = request.args.get('location_id')

    query = Employee.query.filter_by(company_id=company_id)
    if not include_archived:
        query = query.filter_by(is_archived=False)

    # Search by name, employee ID, or email
    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            db.or_(
                Employee.first_name.ilike(search_filter),
                Employee.last_name.ilike(search_filter),
                Employee.employee_id_number.ilike(search_filter),
                Employee.email.ilike(search_filter),
                Employee.designation.ilike(search_filter)
            )
        )

    if department_id:
        try:
            query = query.filter_by(department_id=int(department_id))
        except ValueError:
            pass

    if location_id:
        try:
            query = query.filter_by(location_id=int(location_id))
        except ValueError:
            pass

    if status:
        query = query.filter_by(employment_status=status)

    # Sorting
    can_salary = current_user.has_permission('employee.salary.read')
    allowed_sort_fields = {
        'id': Employee.id,
        'employee_id_number': Employee.employee_id_number,
        'first_name': Employee.first_name,
        'last_name': Employee.last_name,
        'email': Employee.email,
        'joining_date': Employee.joining_date,
        'employment_status': Employee.employment_status
    }
    if can_salary:
        allowed_sort_fields['base_salary'] = Employee.base_salary
    sort_col = allowed_sort_fields.get(sort_by, Employee.id)
    if sort_dir == 'asc':
        query = query.order_by(sort_col.asc())
    else:
        query = query.order_by(sort_col.desc())

    total = query.count()
    employees = query.offset((page - 1) * per_page).limit(per_page).all()

    return jsonify({
        'employees': [emp.to_dict(include_financial=_can_read_employee_financial(emp)) for emp in employees],
        'total': total,
        'page': page,
        'per_page': per_page
    }), 200


@employees_bp.route('/<int:emp_id>', methods=['GET'])
@auth_required
def get_employee(emp_id: int):
    """Retrieves an employee record with tenant & financial authorization check."""
    if current_user.role == UserRole.SUPER_ADMIN.value:
        return jsonify({'error': 'Tenant workspace permission required.'}), 403
    company_id = current_user.primary_company_id
    employee = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not employee:
        return jsonify({'error': 'Employee record not found.'}), 404

    if current_user.role == UserRole.EMPLOYEE.value and not _is_own_employee(employee):
        return jsonify({'error': 'Access denied to other employee records.'}), 403

    include_fin = _can_read_employee_financial(employee)
    if include_fin and not _is_own_employee(employee):
        AuditService.log_event(
            action="FINANCIAL_RECORD_ACCESSED",
            actor=current_user,
            company_id=company_id,
            entity_type="employee",
            entity_id=employee.id,
            details={'scope': 'employee.salary.read'}
        )

    return jsonify({'employee': employee.to_dict(include_financial=include_fin)}), 200


@employees_bp.route('', methods=['POST'])
@hr_manager_required
def create_employee():
    """Creates a new employee record within the company."""
    data = request.get_json() or {}

    company_id = current_user.primary_company_id
    is_hr = current_user.role == UserRole.HR_MANAGER.value
    category = ApprovalCategory.EMPLOYEE_CREATION.value
    requires_approval = is_hr and ApprovalService.is_approval_required(company_id, category)

    emp_id_num = (data.get('employee_id_number') or data.get('employee_id') or '').strip().upper()
    first_name = (data.get('first_name') or '').strip()
    last_name = (data.get('last_name') or '').strip()
    full_name = (data.get('full_name') or '').strip()

    if full_name and not (first_name and last_name):
        parts = full_name.split(' ', 1)
        first_name = parts[0]
        last_name = parts[1] if len(parts) > 1 else 'Staff'

    if not emp_id_num:
        count = Employee.query.filter_by(company_id=company_id).count()
        emp_id_num = f"VRQ-{company_id:02d}-{count + 1:04d}"

    email = normalize_email(data.get('email') or data.get('work_email'))
    phone = (data.get('phone') or '').strip()
    raw_country = (data.get('phone_country') or data.get('country') or 'US').strip()
    country_code_map = {'United States': 'US', 'India': 'IN', 'United Kingdom': 'GB', 'Canada': 'CA', 'Australia': 'AU', 'Germany': 'DE', 'France': 'FR'}
    phone_country = country_code_map.get(raw_country, raw_country[:10])
    dept_id = data.get('department_id')
    location_id = data.get('location_id')
    reporting_manager_id = data.get('reporting_manager_id')
    designation = (data.get('designation') or '').strip() or None
    employment_type = (data.get('employment_type') or 'full_time').strip()
    custom_fields = data.get('custom_fields') if isinstance(data.get('custom_fields'), dict) else {}
    status = data.get('employment_status') or data.get('status') or EmploymentStatus.ACTIVE.value
    joining_date_str = data.get('joining_date') or datetime.now(timezone.utc).strftime('%Y-%m-%d')
    base_salary_val = data.get('base_salary') if data.get('base_salary') is not None else data.get('salary', 0)
    currency = (data.get('currency') or data.get('salary_currency') or 'USD').strip().upper()

    def _log_create_block(reason):
        AuditService.log_event(
            action="EMPLOYEE_CREATE_BLOCKED",
            actor=current_user,
            company_id=company_id,
            entity_type="employee",
            outcome=AuditOutcome.FAILURE.value,
            error_category="validation",
            details={
                'failure_stage': 'validation',
                'failure_reason': reason,
                'description': f"Employee creation blocked: {reason}",
                'new_values': data
            }
        )

    if not emp_id_num:
        _log_create_block('Employee ID number is required.')
        return jsonify({'error': 'Employee ID number is required.'}), 400
    if not first_name or not last_name:
        _log_create_block('First and last names are required.')
        return jsonify({'error': 'First and last names are required.'}), 400
    if not email or '@' not in email:
        _log_create_block('A valid work email address is required.')
        return jsonify({'error': 'A valid work email address is required.'}), 400

    # Parse joining date
    if not joining_date_str:
        _log_create_block('Joining date is required.')
        return jsonify({'error': 'Joining date is required.'}), 400
    try:
        joining_date = datetime.strptime(joining_date_str, '%Y-%m-%d').date()
        today = datetime.now(timezone.utc).date()
        if joining_date > today:
            _log_create_block('Joining date cannot be in the future.')
            return jsonify({'error': 'Joining date cannot be in the future.'}), 400
    except ValueError:
        _log_create_block('Joining date must be in YYYY-MM-DD format.')
        return jsonify({'error': 'Joining date must be in YYYY-MM-DD format.'}), 400

    # Parse base salary
    try:
        base_salary = Decimal(str(base_salary_val))
        if base_salary < Decimal('0.00'):
            _log_create_block('Base salary cannot be negative.')
            return jsonify({'error': 'Base salary cannot be negative.'}), 400
    except Exception:
        _log_create_block('Invalid base salary value.')
        return jsonify({'error': 'Invalid base salary value.'}), 400

    # Check unique constraints within company
    if Employee.query.filter_by(company_id=company_id, employee_id_number=emp_id_num).first():
        err_msg = f"Employee ID '{emp_id_num}' already exists in your company."
        _log_create_block(err_msg)
        return jsonify({'error': err_msg}), 409

    if Employee.query.filter_by(company_id=company_id, email=email).first():
        err_msg = f"An employee record with email '{email}' already exists in your company."
        _log_create_block(err_msg)
        return jsonify({'error': err_msg}), 409

    # Validate department if provided
    if dept_id:
        dept = Department.query.filter_by(id=dept_id, company_id=company_id).first()
        if not dept:
            _log_create_block('Selected department does not exist in your organization.')
            return jsonify({'error': 'Selected department does not exist in your organization.'}), 400

    # Optional phone validation
    phone_norm = None
    if phone:
        res = PhoneService.validate_and_normalize(phone, phone_country)
        if res['valid']:
            phone_norm = res['e164']
        else:
            phone_norm = phone

    # Validate location & reporting manager if provided
    if location_id and not CompanyLocation.query.filter_by(id=location_id, company_id=company_id).first():
        _log_create_block('Selected location does not exist in your organization.')
        return jsonify({'error': 'Selected location does not exist in your organization.'}), 400
    if reporting_manager_id and not Employee.query.filter_by(id=reporting_manager_id, company_id=company_id).first():
        _log_create_block('Selected reporting manager does not exist in your organization.')
        return jsonify({'error': 'Selected reporting manager does not exist in your organization.'}), 400

    # Check if HR Manager requires approval for employee creation
    is_hr = current_user.role == UserRole.HR_MANAGER.value
    requires_approval = is_hr and ApprovalService.is_approval_required(company_id, ApprovalCategory.EMPLOYEE_CREATION.value)

    employee = Employee(
        company_id=company_id,
        employee_id_number=emp_id_num,
        first_name=first_name,
        last_name=last_name,
        email=email,
        phone=phone_norm,
        phone_country=phone_country,
        department_id=dept_id or None,
        location_id=location_id or None,
        reporting_manager_id=reporting_manager_id or None,
        designation=designation,
        employment_type=employment_type,
        custom_fields_json=custom_fields,
        employment_status='pending_approval' if requires_approval else status,
        is_approved=not requires_approval,
        joining_date=joining_date,
        base_salary=base_salary,
        currency=currency
    )
    db.session.add(employee)
    db.session.commit()

    if requires_approval:
        approval_req = ApprovalService.create_request(
            company_id=company_id,
            requester=current_user,
            category=ApprovalCategory.EMPLOYEE_CREATION.value,
            entity_type='employee',
            entity_id=employee.id,
            title=f"New Employee: {employee.full_name} ({employee.employee_id_number})",
            description=f"HR Manager {current_user.full_name} enrolled employee {employee.full_name}. Awaiting Company Admin approval.",
            proposed_values=data
        )
        return jsonify({
            'message': f"Employee '{employee.full_name}' created and submitted for Company Admin approval.",
            'approval_required': True,
            'requires_approval': True,
            'approval_request_id': approval_req.id,
            'approval_request': approval_req.to_dict(),
            'employee': employee.to_dict(include_financial=_can_read_employee_financial(employee))
        }), 201

    AuditService.log_event(
        action="EMPLOYEE_CREATED",
        actor=current_user,
        company_id=company_id,
        entity_type="employee",
        entity_id=employee.id,
        details={'employee_id_number': emp_id_num, 'email': email}
    )

    return jsonify({
        'message': 'Employee created successfully.',
        'employee': employee.to_dict(include_financial=_can_read_employee_financial(employee))
    }), 201


@employees_bp.route('/<int:emp_id>', methods=['PUT', 'PATCH'])
@hr_manager_required
def update_employee(emp_id: int):
    """Updates an employee record with field-level validation and audit logging."""
    company_id = current_user.primary_company_id
    employee = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not employee:
        return jsonify({'error': 'Employee record not found.'}), 404

    data = request.get_json() or {}

    # Check if HR Manager requires approval for this update
    is_hr = current_user.role == UserRole.HR_MANAGER.value
    category = ApprovalCategory.EMPLOYEE_UPDATE.value
    if 'base_salary' in data or 'salary' in data:
        category = ApprovalCategory.SALARY_CHANGE.value
    elif 'department_id' in data:
        category = ApprovalCategory.DEPARTMENT_CHANGE.value
    elif 'employment_status' in data or 'status' in data:
        category = ApprovalCategory.STATUS_CHANGE.value

    requires_approval = is_hr and ApprovalService.is_approval_required(company_id, category)

    def _log_update_block(reason):
        AuditService.log_event(
            action="EMPLOYEE_UPDATE_BLOCKED",
            actor=current_user,
            company_id=company_id,
            entity_type="employee",
            entity_id=employee.id,
            outcome=AuditOutcome.FAILURE.value,
            error_category="validation",
            details={
                'failure_stage': 'validation',
                'failure_reason': reason,
                'description': f"Employee update blocked: {reason}",
                'new_values': data
            }
        )

    if 'first_name' in data:
        fn = (data['first_name'] or '').strip()
        if not fn:
            _log_update_block('First name cannot be empty.')
            return jsonify({'error': 'First name cannot be empty.'}), 400
        employee.first_name = fn

    if 'last_name' in data:
        ln = (data['last_name'] or '').strip()
        if not ln:
            _log_update_block('Last name cannot be empty.')
            return jsonify({'error': 'Last name cannot be empty.'}), 400
        employee.last_name = ln

    if 'email' in data:
        em = normalize_email(data['email'])
        if not em or '@' not in em:
            _log_update_block('Invalid email address.')
            return jsonify({'error': 'Invalid email address.'}), 400
        # Check uniqueness if changed
        if em != employee.email:
            existing = Employee.query.filter_by(company_id=company_id, email=em).first()
            if existing and existing.id != employee.id:
                err_msg = f"Email '{em}' is already assigned to another employee."
                _log_update_block(err_msg)
                return jsonify({'error': err_msg}), 409
            employee.email = em

    if 'employee_id_number' in data:
        code = (data['employee_id_number'] or '').strip().upper()
        if not code:
            _log_update_block('Employee ID number cannot be empty.')
            return jsonify({'error': 'Employee ID number cannot be empty.'}), 400
        if code != employee.employee_id_number:
            existing = Employee.query.filter_by(company_id=company_id, employee_id_number=code).first()
            if existing and existing.id != employee.id:
                err_msg = f"Employee ID '{code}' is already assigned to another employee."
                _log_update_block(err_msg)
                return jsonify({'error': err_msg}), 409
            employee.employee_id_number = code

    if 'department_id' in data:
        dept_id = data['department_id']
        if dept_id:
            dept = Department.query.filter_by(id=dept_id, company_id=company_id).first()
            if not dept:
                _log_update_block('Invalid department.')
                return jsonify({'error': 'Invalid department.'}), 400
            employee.department_id = dept_id
        else:
            employee.department_id = None

    if 'employment_status' in data:
        st = data['employment_status']
        if st in [e.value for e in EmploymentStatus]:
            employee.employment_status = st

    if 'joining_date' in data and data['joining_date']:
        try:
            jd = datetime.strptime(data['joining_date'], '%Y-%m-%d').date()
            today = datetime.now(timezone.utc).date()
            if jd > today:
                _log_update_block('Joining date cannot be in the future.')
                return jsonify({'error': 'Joining date cannot be in the future.'}), 400
            employee.joining_date = jd
        except ValueError:
            _log_update_block('Joining date must be in YYYY-MM-DD format.')
            return jsonify({'error': 'Joining date must be in YYYY-MM-DD format.'}), 400

    if 'base_salary' in data:
        try:
            sal = Decimal(str(data['base_salary']))
            if sal < Decimal('0.00'):
                _log_update_block('Base salary cannot be negative.')
                return jsonify({'error': 'Base salary cannot be negative.'}), 400
            employee.base_salary = sal
        except Exception:
            _log_update_block('Invalid salary value.')
            return jsonify({'error': 'Invalid salary value.'}), 400

    if 'phone' in data:
        phone = (data['phone'] or '').strip()
        country = data.get('phone_country', employee.phone_country or 'US')
        if phone:
            res = PhoneService.validate_and_normalize(phone, country)
            employee.phone = res['e164'] if res['valid'] else phone
            employee.phone_country = country
        else:
            employee.phone = None

    if 'designation' in data:
        employee.designation = (data['designation'] or '').strip() or None
    if 'employment_type' in data and data['employment_type']:
        employee.employment_type = data['employment_type'].strip()
    if 'location_id' in data:
        loc_id = data['location_id'] or None
        if loc_id and not CompanyLocation.query.filter_by(id=loc_id, company_id=company_id).first():
            return jsonify({'error': 'Invalid location selected.'}), 400
        employee.location_id = loc_id
    if 'reporting_manager_id' in data:
        mgr_id = data['reporting_manager_id'] or None
        if mgr_id and (int(mgr_id) == employee.id or not Employee.query.filter_by(id=mgr_id, company_id=company_id).first()):
            return jsonify({'error': 'Invalid reporting manager selected.'}), 400
        employee.reporting_manager_id = mgr_id
    if 'custom_fields' in data and isinstance(data['custom_fields'], dict):
        cf = dict(employee.custom_fields_json or {})
        cf.update(data['custom_fields'])
        employee.custom_fields_json = cf

    if requires_approval:
        # Roll back uncommitted in-memory changes on employee instance
        db.session.rollback()
        # Re-fetch pristine employee record for clean current_values snapshot
        employee = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
        current_values = {
            'first_name': employee.first_name,
            'last_name': employee.last_name,
            'email': employee.email,
            'phone': employee.phone,
            'department_id': employee.department_id,
            'department_name': employee.department.name if employee.department else None,
            'employment_status': employee.employment_status,
            'base_salary': float(employee.base_salary) if employee.base_salary else 0.0,
            'currency': employee.currency
        }
        approval_req = ApprovalService.create_request(
            company_id=company_id,
            requester=current_user,
            category=category,
            entity_type='employee',
            entity_id=employee.id,
            title=f"Employee Update: {employee.full_name} ({category.replace('_', ' ').title()})",
            description=data.get('reason') or f"HR Manager proposed {category.replace('_', ' ')}",
            current_values=current_values,
            proposed_values=data
        )
        return jsonify({
            'message': f"Change request for '{employee.full_name}' submitted for Company Admin approval.",
            'approval_required': True,
            'requires_approval': True,
            'approval_request_id': approval_req.id,
            'approval_request': approval_req.to_dict(),
            'employee': employee.to_dict(include_financial=_can_read_employee_financial(employee))
        }), 200

    db.session.commit()

    AuditService.log_event(
        action="EMPLOYEE_UPDATED",
        actor=current_user,
        company_id=company_id,
        entity_type="employee",
        entity_id=employee.id,
        details={'employee_id_number': employee.employee_id_number}
    )

    return jsonify({
        'message': 'Employee updated successfully.',
        'employee': employee.to_dict(include_financial=_can_read_employee_financial(employee))
    }), 200


@employees_bp.route('/<int:emp_id>', methods=['DELETE'])
@hr_manager_required
def delete_employee(emp_id: int):
    """Archives an employee record safely instead of permanent destruction (supports ?permanent=true for unapproved drafts)."""
    company_id = current_user.primary_company_id
    employee = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not employee:
        return jsonify({'error': 'Employee record not found.'}), 404

    emp_code = employee.employee_id_number
    emp_email = employee.email
    permanent = request.args.get('permanent', 'false').lower() == 'true'

    if permanent and not employee.is_approved:
        db.session.delete(employee)
        action_name = "EMPLOYEE_DELETED"
        msg = f"Unapproved employee draft '{emp_code}' removed."
    else:
        employee.is_archived = True
        if employee.employment_status == EmploymentStatus.ACTIVE.value:
            employee.employment_status = EmploymentStatus.OFFBOARDED.value
        action_name = "EMPLOYEE_ARCHIVED"
        msg = f"Employee record '{emp_code}' archived safely (audit & payroll retention preserved)."

    db.session.commit()

    AuditService.log_event(
        action=action_name,
        actor=current_user,
        company_id=company_id,
        entity_type="employee",
        entity_id=emp_id,
        details={'employee_id_number': emp_code, 'email': emp_email}
    )

    return jsonify({'message': msg}), 200


@employees_bp.route('/<int:emp_id>/offboard', methods=['POST'])
@hr_manager_required
def offboard_employee(emp_id: int):
    """Processes resignation, offboarding timeline, and final settlement calculation."""
    company_id = current_user.primary_company_id
    employee = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not employee:
        return jsonify({'error': 'Employee record not found.'}), 404

    data = request.get_json() or {}
    resign_str = data.get('resignation_date')
    offboard_str = data.get('offboarding_date') or datetime.now(timezone.utc).strftime('%Y-%m-%d')
    reason = (data.get('reason') or data.get('offboarding_reason') or 'Resignation / Exit').strip()

    try:
        if resign_str:
            employee.resignation_date = datetime.strptime(resign_str[:10], '%Y-%m-%d').date()
        employee.offboarding_date = datetime.strptime(offboard_str[:10], '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'error': 'Dates must be in YYYY-MM-DD format.'}), 400

    employee.offboarding_reason = reason
    employee.employment_status = EmploymentStatus.OFFBOARDED.value
    if data.get('final_settlement_amount') is not None:
        employee.final_settlement_amount = Decimal(str(data['final_settlement_amount']))
    else:
        employee.final_settlement_amount = employee.base_salary or Decimal('0.00')
    employee.final_settlement_status = data.get('final_settlement_status') or 'calculated'
    if data.get('archive'):
        employee.is_archived = True

    db.session.commit()
    AuditService.log_event(
        action="EMPLOYEE_OFFBOARDED",
        actor=current_user,
        company_id=company_id,
        entity_type="employee",
        entity_id=employee.id,
        details={
            'employee_id_number': employee.employee_id_number,
            'settlement_status': employee.final_settlement_status,
        }
    )
    return jsonify({'message': 'Employee offboarding and final settlement recorded.', 'employee': employee.to_dict(include_financial=_can_read_employee_financial(employee))}), 200


@employees_bp.route('/<int:emp_id>/documents', methods=['GET'])
@auth_required
def list_employee_documents(emp_id: int):
    company_id = current_user.primary_company_id
    employee = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not employee:
        return jsonify({'error': 'Employee not found.'}), 404
    if current_user.role == UserRole.EMPLOYEE.value and employee.user_id != current_user.id:
        return jsonify({'error': 'Access denied.'}), 403
    docs = EmployeeDocument.query.filter_by(company_id=company_id, employee_id=employee.id).order_by(EmployeeDocument.created_at.desc()).all()
    return jsonify({'documents': [d.to_dict() for d in docs]}), 200


@employees_bp.route('/<int:emp_id>/documents', methods=['POST'])
@auth_required
def upload_employee_document(emp_id: int):
    company_id = current_user.primary_company_id
    employee = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not employee:
        return jsonify({'error': 'Employee not found.'}), 404

    is_hr = current_user.role in (UserRole.COMPANY_ADMIN.value, UserRole.COMPANY_OWNER.value, UserRole.HR_MANAGER.value) or current_user.has_permission('employees.manage')
    if not is_hr and employee.user_id != current_user.id:
        return jsonify({'error': 'Permission denied.'}), 403

    if 'file' not in request.files:
        return jsonify({'error': 'No file attached.'}), 400
    file = request.files['file']
    if not file or not file.filename:
        return jsonify({'error': 'Invalid filename.'}), 400

    ext = file.filename.rsplit('.', 1)[-1].lower() if '.' in file.filename else ''
    if ext not in ALLOWED_DOC_EXTENSIONS:
        return jsonify({'error': f"Unsupported file type '.{ext}'. Allowed: {', '.join(sorted(ALLOWED_DOC_EXTENSIONS))}"}), 400

    file.seek(0, os.SEEK_END)
    size = file.tell()
    file.seek(0)
    if size > MAX_DOC_SIZE_BYTES:
        return jsonify({'error': 'File size exceeds 5 MB limit.'}), 400

    upload_root = current_app.config.get('UPLOAD_FOLDER') or os.path.join(current_app.instance_path, 'uploads')
    upload_dir = os.path.join(upload_root, f'company_{company_id}', f'emp_{employee.id}')
    os.makedirs(upload_dir, exist_ok=True)
    safe_name = secure_filename(file.filename)
    stored_name = f"{secrets.token_hex(8)}_{safe_name}"
    full_path = os.path.join(upload_dir, stored_name)
    file.save(full_path)

    doc = EmployeeDocument(
        company_id=company_id,
        employee_id=employee.id,
        doc_type=(request.form.get('doc_type') or 'ID_Proof').strip(),
        file_name=safe_name,
        stored_path=full_path,
        mime_type=file.mimetype,
        file_size=size,
        verification_status='verified' if is_hr else 'pending',
        uploaded_by_id=current_user.id,
    )
    db.session.add(doc)
    db.session.commit()
    return jsonify({'message': 'Document uploaded securely.', 'document': doc.to_dict()}), 201


@employees_bp.route('/<int:emp_id>/documents/<int:doc_id>', methods=['DELETE'])
@hr_manager_required
def delete_employee_document(emp_id: int, doc_id: int):
    company_id = current_user.primary_company_id
    doc = EmployeeDocument.query.filter_by(id=doc_id, employee_id=emp_id, company_id=company_id).first()
    if not doc:
        return jsonify({'error': 'Document not found.'}), 404
    if doc.stored_path and os.path.exists(doc.stored_path):
        try:
            os.remove(doc.stored_path)
        except OSError:
            pass
    db.session.delete(doc)
    db.session.commit()
    return jsonify({'message': 'Document removed.'}), 200


@employees_bp.route('/export/csv', methods=['GET'])
@hr_manager_required
def export_employees_csv():
    """
    Exports employees to CSV with spreadsheet formula injection protection.
    Every string cell starting with =, +, -, @ is sanitized.
    """
    company_id = current_user.primary_company_id
    employees = Employee.query.filter_by(company_id=company_id).order_by(Employee.id.asc()).all()

    output = io.StringIO()
    writer = csv.writer(output)

    # Export CSV with permission-gated salary column
    can_export_salary = current_user.has_permission('payroll.export') or current_user.has_permission('employee.salary.read')
    writer.writerow([
        'Employee ID', 'First Name', 'Last Name', 'Work Email',
        'Phone', 'Department', 'Status', 'Joining Date',
        'Base Salary' if can_export_salary else 'Compensation Scope', 'Currency'
    ])

    for emp in employees:
        writer.writerow([
            sanitize_csv_cell(emp.employee_id_number),
            sanitize_csv_cell(emp.first_name),
            sanitize_csv_cell(emp.last_name),
            sanitize_csv_cell(emp.email),
            sanitize_csv_cell(emp.phone or ''),
            sanitize_csv_cell(emp.department.name if emp.department else 'Unassigned'),
            sanitize_csv_cell(emp.employment_status),
            sanitize_csv_cell(emp.joining_date.isoformat() if emp.joining_date else ''),
            sanitize_csv_cell(float(emp.base_salary) if (can_export_salary and emp.base_salary is not None) else 'Restricted'),
            sanitize_csv_cell(emp.currency)
        ])

    AuditService.log_event(
        action="EMPLOYEE_CSV_EXPORT",
        actor=current_user,
        company_id=company_id,
        entity_type="employee",
        details={'exported_records': len(employees)}
    )

    csv_data = output.getvalue()
    filename = f"employees_export_{date.today().isoformat()}.csv"
    return Response(
        csv_data,
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment;filename={filename}"}
    )


# =====================================================================
# STRICT SALARY, ENCRYPTED BANK DETAILS & BULK CSV IMPORT
# =====================================================================

@employees_bp.route('/<int:emp_id>/salary', methods=['GET'])
@auth_required
def get_employee_salary(emp_id: int):
    """Strictly restricts employee salary details to Accountant, explicit salary.read holder, or employee owner."""
    if current_user.role == UserRole.SUPER_ADMIN.value:
        return jsonify({'error': 'Tenant workspace permission required (Super Admin blocked).'}), 403

    company_id = current_user.primary_company_id
    emp = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not emp:
        return jsonify({'error': 'Employee record not found.'}), 404

    if not _can_read_employee_financial(emp):
        AuditService.log_event(
            action="FINANCIAL_ACCESS_DENIED",
            actor=current_user,
            company_id=company_id,
            entity_type="employee",
            entity_id=emp.id,
            outcome=AuditOutcome.DENIED.value,
            error_category="FORBIDDEN_FINANCIAL_ACCESS",
            details={'required_permission': 'employee.salary.read', 'user_role': current_user.role}
        )
        return jsonify({'error': 'Financial permission required: employee.salary.read.', 'code': 'FORBIDDEN'}), 403

    history = EmployeeSalaryRecord.query.filter_by(company_id=company_id, employee_id=emp.id).order_by(EmployeeSalaryRecord.effective_from.desc(), EmployeeSalaryRecord.id.desc()).all()
    if not _is_own_employee(emp):
        AuditService.log_event(
            action="FINANCIAL_RECORD_ACCESSED",
            actor=current_user,
            company_id=company_id,
            entity_type="employee_salary",
            entity_id=emp.id,
            details={'employee_id_number': emp.employee_id_number}
        )

    return jsonify({
        'employee_id': emp.id,
        'employee_id_number': emp.employee_id_number,
        'full_name': emp.full_name,
        'base_salary': float(emp.base_salary) if emp.base_salary is not None else 0.0,
        'currency': emp.currency,
        'salary_history': [h.to_dict() for h in history],
    }), 200


@employees_bp.route('/<int:emp_id>/salary-revision-request', methods=['POST'])
@hr_manager_required
def submit_salary_revision_request(emp_id: int):
    """Allows HR Manager or Admin to propose a salary revision via Four-Eyes Approval without revealing restricted info."""
    company_id = current_user.primary_company_id
    emp = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not emp:
        return jsonify({'error': 'Employee record not found.'}), 404

    data = request.get_json() or {}
    raw_salary = data.get('proposed_salary') if data.get('proposed_salary') is not None else data.get('base_salary')
    if raw_salary is None:
        return jsonify({'error': 'proposed_salary is required.'}), 400
    try:
        proposed_sal = Decimal(str(raw_salary))
        if proposed_sal <= Decimal('0.00'):
            return jsonify({'error': 'Proposed salary must be greater than zero.'}), 400
    except Exception:
        return jsonify({'error': 'Invalid numeric salary amount.'}), 400

    reason = (data.get('reason') or 'Salary revision proposal').strip()
    approval_req = ApprovalService.create_request(
        company_id=company_id,
        requester=current_user,
        category=ApprovalCategory.SALARY_CHANGE.value,
        entity_type='employee',
        entity_id=emp.id,
        title=f"Salary Revision Request: {emp.full_name} ({emp.employee_id_number})",
        description=reason,
        current_values={'base_salary': float(emp.base_salary or 0), 'currency': emp.currency},
        proposed_values={'base_salary': float(proposed_sal), 'currency': data.get('currency') or emp.currency, 'reason': reason}
    )

    return jsonify({
        'message': f"Salary revision request for '{emp.full_name}' submitted for authorization.",
        'approval_request': {
            'id': approval_req.id,
            'status': approval_req.status,
            'title': approval_req.title,
            'category': approval_req.category,
        }
    }), 201


@employees_bp.route('/<int:emp_id>/bank-details', methods=['GET', 'PUT'])
@auth_required
def manage_employee_bank_details(emp_id: int):
    """
    Encrypted banking credentials endpoint:
    - GET: Strictly Accountant (`employee.bank.read`) or Employee own record. HR/Unprivileged Admin/Super Admin get 403.
      Masked by default; pass `?reveal=true` to decrypt & log access.
    - PUT: Accountant (`employee.bank.update`) updates directly (Fernet encrypted); Employee owner submits approval request.
    """
    if current_user.role == UserRole.SUPER_ADMIN.value:
        return jsonify({'error': 'Tenant privacy shield: Super Admin cannot access company banking details.'}), 403

    company_id = current_user.primary_company_id
    emp = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not emp:
        return jsonify({'error': 'Employee record not found.'}), 404

    is_own = _is_own_employee(emp)

    if request.method == 'GET':
        can_read = is_own or (
            current_user.role != UserRole.EMPLOYEE.value and current_user.has_permission('employee.bank.read')
        )
        if not can_read:
            AuditService.log_event(
                action="BANK_DETAILS_ACCESS_DENIED",
                actor=current_user,
                company_id=company_id,
                entity_type="employee_bank_detail",
                entity_id=emp.id,
                outcome=AuditOutcome.DENIED.value,
                error_category="FORBIDDEN_BANK_ACCESS",
                details={'required_permission': 'employee.bank.read', 'user_role': current_user.role}
            )
            return jsonify({'error': 'Banking permission required: employee.bank.read.', 'code': 'FORBIDDEN'}), 403

        bank = EmployeeBankDetail.query.filter_by(company_id=company_id, employee_id=emp.id).first()
        reveal = request.args.get('reveal', 'false').lower() == 'true'
        if reveal or not is_own:
            AuditService.log_event(
                action="BANK_DETAILS_ACCESSED",
                actor=current_user,
                company_id=company_id,
                entity_type="employee_bank_detail",
                entity_id=emp.id,
                details={'revealed': reveal, 'employee_id_number': emp.employee_id_number}
            )
        return jsonify({'bank_details': bank.to_dict(include_unmasked=reveal) if bank else None}), 200

    # PUT / update banking details
    can_update = current_user.has_permission('employee.bank.update')
    if not can_update and not is_own:
        AuditService.log_event(
            action="BANK_DETAILS_UPDATE_DENIED",
            actor=current_user,
            company_id=company_id,
            entity_type="employee_bank_detail",
            entity_id=emp.id,
            outcome=AuditOutcome.DENIED.value,
            error_category="FORBIDDEN_BANK_UPDATE",
            details={'user_role': current_user.role}
        )
        return jsonify({'error': 'Permission denied: employee.bank.update required.'}), 403

    data = request.get_json() or {}
    holder = (data.get('account_holder_name') or emp.full_name).strip()
    bank_name = (data.get('bank_name') or '').strip()
    acct_num = (data.get('account_number') or '').strip()
    ifsc = (data.get('routing_or_ifsc') or data.get('ifsc_code') or '').strip().upper()
    acct_type = (data.get('account_type') or 'checking').strip().lower()
    currency = (data.get('currency') or emp.currency or 'INR').strip().upper()

    if not bank_name or not acct_num or len(acct_num) < 6 or not ifsc or len(ifsc) < 4:
        return jsonify({'error': 'Valid bank_name, account_number (6+ chars), and routing_or_ifsc are required.'}), 400

    if not can_update and is_own:
        # Employee requests bank change -> goes through Four-Eyes Approval
        req = ApprovalService.create_request(
            company_id=company_id,
            requester=current_user,
            category=ApprovalCategory.EMPLOYEE_UPDATE.value,
            entity_type='bank_detail',
            entity_id=emp.id,
            title=f"Bank Details Update Request: {emp.full_name}",
            description=f"Self-service banking change to {bank_name} (XXXX{acct_num[-4:]})",
            current_values={'masked_account': 'Updated request'},
            proposed_values={
                'account_holder_name': holder,
                'bank_name': bank_name,
                'account_number': acct_num,
                'routing_or_ifsc': ifsc,
                'account_type': acct_type,
                'currency': currency,
            }
        )
        return jsonify({'message': 'Bank details update submitted for approval.', 'approval_request_id': req.id}), 202

    bank = EmployeeBankDetail.query.filter_by(company_id=company_id, employee_id=emp.id).first()
    if not bank:
        bank = EmployeeBankDetail(company_id=company_id, employee_id=emp.id)
        db.session.add(bank)

    bank.account_holder_name = holder
    bank.bank_name = bank_name
    bank.account_type = acct_type
    bank.currency = currency
    bank.is_verified = bool(data.get('is_verified', True))
    bank.updated_by_id = current_user.id
    bank.set_sensitive_fields(acct_num, ifsc)
    db.session.commit()

    AuditService.log_event(
        action="BANK_DETAILS_UPDATED",
        actor=current_user,
        company_id=company_id,
        entity_type="employee_bank_detail",
        entity_id=emp.id,
        details={'bank_name': bank_name, 'account_last4': bank.account_last4}
    )
    return jsonify({'message': 'Encrypted bank details saved.', 'bank_details': bank.to_dict(include_unmasked=False)}), 200


@employees_bp.route('/import', methods=['POST'])
@hr_manager_required
def import_employees_bulk():
    """Bulk CSV employee import with duplicate detection, sanitization, validation, and Four-Eyes hold for HR."""
    company_id = current_user.primary_company_id
    is_hr = current_user.role == UserRole.HR_MANAGER.value
    requires_approval = is_hr and ApprovalService.is_approval_required(company_id, ApprovalCategory.EMPLOYEE_CREATION.value)

    rows = []
    if 'file' in request.files:
        f = request.files['file']
        raw_text = f.read().decode('utf-8-sig', errors='replace')
        reader = csv.DictReader(io.StringIO(raw_text))
        rows = list(reader)
    else:
        payload = request.get_json() or {}
        rows = payload.get('rows') or []

    if not rows:
        return jsonify({'error': 'No employee rows provided in CSV file or payload.'}), 400

    dept_by_name = {d.name.lower(): d.id for d in Department.query.filter_by(company_id=company_id).all()}
    existing_ids = {e.employee_id_number.upper() for e in Employee.query.filter_by(company_id=company_id).all()}
    existing_emails = {e.email.lower() for e in Employee.query.filter_by(company_id=company_id).all()}

    created_count = 0
    pending_count = 0
    skipped_count = 0
    errors = []

    for idx, row in enumerate(rows, start=1):
        norm_row = {str(k).strip().lower().replace(' ', '_'): (str(v).strip() if v is not None else '') for k, v in row.items()}
        emp_code = (norm_row.get('employee_id') or norm_row.get('employee_id_number') or '').upper()
        first_name = norm_row.get('first_name') or ''
        last_name = norm_row.get('last_name') or ''
        full_name = norm_row.get('full_name') or ''
        if full_name and not (first_name and last_name):
            parts = full_name.split(' ', 1)
            first_name = parts[0]
            last_name = parts[1] if len(parts) > 1 else 'Staff'
        email = normalize_email(norm_row.get('email') or norm_row.get('work_email'))
        designation = norm_row.get('designation') or None
        dept_name = (norm_row.get('department') or norm_row.get('department_name') or '').lower()
        dept_id = dept_by_name.get(dept_name)

        if not first_name or not email or '@' not in email:
            errors.append({'row': idx, 'error': 'Missing valid full/first name or work email'})
            skipped_count += 1
            continue

        if not emp_code:
            emp_code = f"VRQ-{company_id:02d}-{Employee.query.filter_by(company_id=company_id).count() + created_count + 1:04d}"

        if emp_code in existing_ids or email in existing_emails:
            errors.append({'row': idx, 'error': f"Duplicate employee ID '{emp_code}' or email '{email}'"})
            skipped_count += 1
            continue

        try:
            jd_str = norm_row.get('joining_date') or date.today().isoformat()
            jd = datetime.strptime(jd_str[:10], '%Y-%m-%d').date()
        except ValueError:
            jd = date.today()

        emp = Employee(
            company_id=company_id,
            employee_id_number=emp_code,
            first_name=first_name,
            last_name=last_name or 'Staff',
            email=email,
            phone=norm_row.get('phone') or None,
            designation=designation,
            department_id=dept_id,
            employment_status='pending_approval' if requires_approval else EmploymentStatus.ACTIVE.value,
            is_approved=not requires_approval,
            joining_date=jd,
            base_salary=Decimal('0.00'),
            currency=(norm_row.get('currency') or 'INR').upper()[:10],
        )
        db.session.add(emp)
        db.session.flush()
        existing_ids.add(emp_code)
        existing_emails.add(email)

        if requires_approval:
            ApprovalService.create_request(
                company_id=company_id,
                requester=current_user,
                category=ApprovalCategory.EMPLOYEE_CREATION.value,
                entity_type='employee',
                entity_id=emp.id,
                title=f"Bulk Import Employee: {emp.full_name} ({emp_code})",
                description='Bulk CSV import onboarding approval',
                current_values={},
                proposed_values={'first_name': emp.first_name, 'last_name': emp.last_name, 'email': emp.email, 'employee_id_number': emp_code}
            )
            pending_count += 1
        created_count += 1

    db.session.commit()
    AuditService.log_event(
        action="EMPLOYEE_BULK_IMPORT",
        actor=current_user,
        company_id=company_id,
        entity_type="employee",
        details={'created': created_count, 'pending_approval': pending_count, 'skipped': skipped_count}
    )

    return jsonify({
        'message': f"Imported {created_count} employee(s) ({pending_count} pending approval, {skipped_count} skipped).",
        'created_count': created_count,
        'pending_approval_count': pending_count,
        'skipped_count': skipped_count,
        'errors': errors[:50]
    }), 201

from datetime import datetime, date, timezone
from decimal import Decimal
from flask import Blueprint, request, jsonify
from flask_login import current_user
from app.models.base import db
from app.models.employee import Employee
from app.models.industry import CompanyLocation
from app.models.workforce_ops import (
    Shift, ShiftAllocation, AttendanceRecord, HolidayCalendar,
    LeaveType, LeaveBalance, LeaveRequest
)
from app.services.audit_service import AuditService
from app.utils.decorators import auth_required, permission_required
from app.utils.tenant import get_current_company_id

attendance_bp = Blueprint('attendance', __name__, url_prefix='/api/attendance')


def _parse_date(val):
    if not val:
        return None
    if isinstance(val, date):
        return val
    return datetime.strptime(str(val)[:10], '%Y-%m-%d').date()


# ── SHIFTS & DUTY ROSTERS ─────────────────────────────────────────────────────
@attendance_bp.route('/shifts', methods=['GET'])
@auth_required
def list_shifts():
    company_id = get_current_company_id()
    shifts = Shift.query.filter_by(company_id=company_id, is_active=True).order_by(Shift.name.asc()).all()
    return jsonify({'shifts': [s.to_dict() for s in shifts]}), 200


@attendance_bp.route('/shifts', methods=['POST'])
@permission_required('attendance.manage')
def create_shift():
    company_id = get_current_company_id()
    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    if not name:
        return jsonify({'error': 'Shift name is required.'}), 400
    loc_id = data.get('location_id') or None
    if loc_id and not CompanyLocation.query.filter_by(id=loc_id, company_id=company_id).first():
        return jsonify({'error': 'Location not found in your company.'}), 404

    sh = Shift(
        company_id=company_id,
        location_id=loc_id,
        name=name,
        shift_type=(data.get('shift_type') or 'general').strip(),
        start_time=(data.get('start_time') or '09:00').strip(),
        end_time=(data.get('end_time') or '18:00').strip(),
        weekly_offs=(data.get('weekly_offs') or 'Sat,Sun').strip(),
    )
    db.session.add(sh)
    db.session.commit()
    return jsonify({'message': 'Shift created.', 'shift': sh.to_dict()}), 201


@attendance_bp.route('/shifts/<int:shift_id>', methods=['DELETE'])
@permission_required('attendance.manage')
def delete_shift(shift_id: int):
    company_id = get_current_company_id()
    sh = Shift.query.filter_by(id=shift_id, company_id=company_id).first()
    if not sh:
        return jsonify({'error': 'Shift not found.'}), 404
    sh.is_active = False
    db.session.commit()
    return jsonify({'message': 'Shift archived.'}), 200


# ── SHIFT ALLOCATIONS (ROSTER) ────────────────────────────────────────────────
@attendance_bp.route('/shift-allocations', methods=['GET'])
@auth_required
def list_shift_allocations():
    company_id = get_current_company_id()
    q = ShiftAllocation.query.filter_by(company_id=company_id)
    if current_user.role == 'EMPLOYEE' and not current_user.has_permission('attendance.manage'):
        own_emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
        if own_emp:
            q = q.filter_by(employee_id=own_emp.id)
    allocs = q.order_by(ShiftAllocation.effective_from.desc()).all()
    return jsonify({'allocations': [a.to_dict() for a in allocs]}), 200


@attendance_bp.route('/shift-allocations', methods=['POST'])
@permission_required('attendance.manage')
def create_shift_allocation():
    company_id = get_current_company_id()
    data = request.get_json() or {}
    emp_id = data.get('employee_id')
    shift_id = data.get('shift_id')
    eff_from = _parse_date(data.get('effective_from')) or date.today()

    emp = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    sh = Shift.query.filter_by(id=shift_id, company_id=company_id).first()
    if not emp or not sh:
        return jsonify({'error': 'Employee or Shift not found in your company.'}), 404

    alloc = ShiftAllocation(
        company_id=company_id,
        shift_id=sh.id,
        employee_id=emp.id,
        location_id=data.get('location_id') or sh.location_id or emp.location_id,
        effective_from=eff_from,
        effective_to=_parse_date(data.get('effective_to')),
        notes=(data.get('notes') or '').strip() or None,
    )
    db.session.add(alloc)
    db.session.commit()
    return jsonify({'message': 'Shift allocated successfully.', 'allocation': alloc.to_dict()}), 201


@attendance_bp.route('/shift-allocations/<int:alloc_id>', methods=['DELETE'])
@permission_required('attendance.manage')
def delete_shift_allocation(alloc_id: int):
    company_id = get_current_company_id()
    alloc = ShiftAllocation.query.filter_by(id=alloc_id, company_id=company_id).first()
    if not alloc:
        return jsonify({'error': 'Allocation not found.'}), 404
    db.session.delete(alloc)
    db.session.commit()
    return jsonify({'message': 'Shift allocation removed.'}), 200


# ── ATTENDANCE RECORDS & CHECK-IN / CHECK-OUT ─────────────────────────────────
@attendance_bp.route('/records', methods=['GET'])
@auth_required
def list_attendance():
    company_id = get_current_company_id()
    emp_id = request.args.get('employee_id', type=int)
    loc_id = request.args.get('location_id', type=int)
    work_date = _parse_date(request.args.get('work_date'))

    q = AttendanceRecord.query.filter_by(company_id=company_id)
    if current_user.role == 'EMPLOYEE' and not current_user.has_permission('attendance.manage'):
        own_emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
        if not own_emp:
            return jsonify({'records': []}), 200
        q = q.filter_by(employee_id=own_emp.id)
    elif emp_id:
        q = q.filter_by(employee_id=emp_id)

    if loc_id:
        q = q.filter_by(location_id=loc_id)
    if work_date:
        q = q.filter_by(work_date=work_date)

    records = q.order_by(AttendanceRecord.work_date.desc(), AttendanceRecord.id.desc()).limit(200).all()
    return jsonify({'records': [r.to_dict() for r in records]}), 200


@attendance_bp.route('/records', methods=['POST'])
@permission_required('attendance.manage')
def log_attendance_record():
    company_id = get_current_company_id()
    data = request.get_json() or {}
    emp_id = data.get('employee_id')
    work_dt = _parse_date(data.get('work_date')) or date.today()
    status = (data.get('status') or 'present').strip().lower()

    emp = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not emp:
        return jsonify({'error': 'Employee not found in your company.'}), 404

    rec = AttendanceRecord.query.filter_by(company_id=company_id, employee_id=emp.id, work_date=work_dt).first()
    if not rec:
        rec = AttendanceRecord(
            company_id=company_id,
            employee_id=emp.id,
            work_date=work_dt,
            location_id=data.get('location_id') or emp.location_id,
            shift_id=data.get('shift_id') or None,
        )
        db.session.add(rec)

    rec.status = status
    rec.overtime_hours = Decimal(str(data.get('overtime_hours', 0)))
    rec.notes = (data.get('notes') or rec.notes)
    if status in ('present', 'late', 'wfh') and not rec.check_in:
        rec.check_in = datetime.now(timezone.utc)
    db.session.commit()
    return jsonify({'message': 'Attendance recorded.', 'record': rec.to_dict()}), 201


@attendance_bp.route('/check-in', methods=['POST'])
@auth_required
def self_check_in():
    company_id = get_current_company_id()
    emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
    if not emp:
        return jsonify({'error': 'No employee profile linked to your user account.'}), 404

    data = request.get_json() or {}
    today = date.today()
    rec = AttendanceRecord.query.filter_by(company_id=company_id, employee_id=emp.id, work_date=today).first()
    if rec and rec.check_in:
        return jsonify({'message': 'Already checked in today.', 'record': rec.to_dict()}), 200

    if not rec:
        rec = AttendanceRecord(
            company_id=company_id,
            employee_id=emp.id,
            location_id=emp.location_id,
            work_date=today,
        )
        db.session.add(rec)

    rec.check_in = datetime.now(timezone.utc)
    rec.status = 'wfh' if data.get('wfh') else 'present'
    db.session.commit()
    return jsonify({'message': 'Checked in successfully.', 'record': rec.to_dict()}), 200


@attendance_bp.route('/check-out', methods=['POST'])
@auth_required
def self_check_out():
    company_id = get_current_company_id()
    emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
    if not emp:
        return jsonify({'error': 'No employee profile linked to your user account.'}), 404

    today = date.today()
    rec = AttendanceRecord.query.filter_by(company_id=company_id, employee_id=emp.id, work_date=today).first()
    if not rec or not rec.check_in:
        return jsonify({'error': 'Please check in first before checking out.'}), 400

    now = datetime.now(timezone.utc)
    rec.check_out = now
    worked_hours = (now - rec.check_in).total_seconds() / 3600.0
    if worked_hours > 9.0:
        rec.overtime_hours = Decimal(str(round(worked_hours - 9.0, 2)))
    db.session.commit()
    return jsonify({'message': 'Checked out successfully.', 'record': rec.to_dict()}), 200


# ── HOLIDAYS & LEAVES ─────────────────────────────────────────────────────────
@attendance_bp.route('/holidays', methods=['GET'])
@auth_required
def list_holidays():
    company_id = get_current_company_id()
    holidays = HolidayCalendar.query.filter_by(company_id=company_id).order_by(HolidayCalendar.holiday_date.asc()).all()
    return jsonify({'holidays': [h.to_dict() for h in holidays]}), 200


@attendance_bp.route('/holidays', methods=['POST'])
@permission_required('attendance.manage')
def create_holiday():
    company_id = get_current_company_id()
    data = request.get_json() or {}
    hdate = _parse_date(data.get('holiday_date'))
    name = (data.get('name') or '').strip()
    if not hdate or not name:
        return jsonify({'error': 'Holiday date and name are required.'}), 400
    hol = HolidayCalendar(
        company_id=company_id,
        holiday_date=hdate,
        name=name,
        location_id=data.get('location_id') or None,
        is_optional=bool(data.get('is_optional', False)),
    )
    db.session.add(hol)
    db.session.commit()
    return jsonify({'message': 'Holiday added.', 'holiday': hol.to_dict()}), 201


@attendance_bp.route('/leave-types', methods=['GET'])
@auth_required
def list_leave_types():
    company_id = get_current_company_id()
    types = LeaveType.query.filter_by(company_id=company_id).order_by(LeaveType.name.asc()).all()
    return jsonify({'leave_types': [t.to_dict() for t in types]}), 200


@attendance_bp.route('/leave-balances', methods=['GET'])
@auth_required
def get_leave_balances():
    company_id = get_current_company_id()
    emp_id = request.args.get('employee_id', type=int)
    if not emp_id:
        own_emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
        if not own_emp:
            return jsonify({'balances': []}), 200
        emp_id = own_emp.id
    elif current_user.role == 'EMPLOYEE' and not current_user.has_permission('attendance.manage'):
        own_emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
        if not own_emp or own_emp.id != emp_id:
            return jsonify({'error': 'Access denied.'}), 403

    emp = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not emp:
        return jsonify({'error': 'Employee not found.'}), 404

    year = date.today().year
    ltypes = LeaveType.query.filter_by(company_id=company_id).all()
    balances = []
    for lt in ltypes:
        bal = LeaveBalance.query.filter_by(employee_id=emp.id, leave_type_id=lt.id, year=year).first()
        if not bal:
            bal = LeaveBalance(
                company_id=company_id, employee_id=emp.id, leave_type_id=lt.id,
                year=year, allocated_days=lt.annual_quota, used_days=Decimal('0.0')
            )
            db.session.add(bal)
            db.session.flush()
        balances.append(bal.to_dict())
    db.session.commit()
    return jsonify({'balances': balances}), 200


@attendance_bp.route('/leave-requests', methods=['GET'])
@auth_required
def list_leave_requests():
    company_id = get_current_company_id()
    q = LeaveRequest.query.filter_by(company_id=company_id)
    if current_user.role == 'EMPLOYEE' and not current_user.has_permission('attendance.manage'):
        own_emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
        if not own_emp:
            return jsonify({'leave_requests': []}), 200
        q = q.filter_by(employee_id=own_emp.id)
    reqs = q.order_by(LeaveRequest.created_at.desc()).all()
    return jsonify({'leave_requests': [r.to_dict() for r in reqs]}), 200


@attendance_bp.route('/leave-requests', methods=['POST'])
@auth_required
def submit_leave_request():
    company_id = get_current_company_id()
    data = request.get_json() or {}
    emp_id = data.get('employee_id')
    if not emp_id:
        own_emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
        if not own_emp:
            return jsonify({'error': 'No employee profile linked to account.'}), 400
        emp_id = own_emp.id
    elif not current_user.has_permission('attendance.manage'):
        own_emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
        if not own_emp or own_emp.id != emp_id:
            return jsonify({'error': 'Cannot submit leave for another employee.'}), 403

    s_date = _parse_date(data.get('start_date'))
    e_date = _parse_date(data.get('end_date'))
    leave_type_id = data.get('leave_type_id')
    reason = (data.get('reason') or '').strip()

    if not s_date or not e_date or not leave_type_id or not reason:
        return jsonify({'error': 'leave_type_id, start_date, end_date, and reason are required.'}), 400
    if e_date < s_date:
        return jsonify({'error': 'end_date cannot be before start_date.'}), 400

    lt = LeaveType.query.filter_by(id=leave_type_id, company_id=company_id).first()
    if not lt:
        return jsonify({'error': 'Invalid leave type.'}), 404

    days = Decimal(str((e_date - s_date).days + 1))
    req = LeaveRequest(
        company_id=company_id,
        employee_id=emp_id,
        leave_type_id=lt.id,
        start_date=s_date,
        end_date=e_date,
        total_days=days,
        reason=reason,
        status='pending',
    )
    db.session.add(req)
    db.session.commit()
    AuditService.log_event(
        action="LEAVE_REQUEST_SUBMITTED",
        actor=current_user,
        company_id=company_id,
        entity_type="leave_request",
        entity_id=req.id,
        details={'days': float(days), 'leave_type': lt.code}
    )
    return jsonify({'message': 'Leave request submitted.', 'leave_request': req.to_dict()}), 201


@attendance_bp.route('/leave-requests/<int:req_id>/review', methods=['POST'])
@permission_required('attendance.manage')
def review_leave_request(req_id: int):
    company_id = get_current_company_id()
    req = LeaveRequest.query.filter_by(id=req_id, company_id=company_id).first()
    if not req:
        return jsonify({'error': 'Leave request not found.'}), 404
    if req.status != 'pending':
        return jsonify({'error': f'Leave request already processed ({req.status}).'}), 409

    data = request.get_json() or {}
    decision = (data.get('decision') or '').strip().lower()
    if decision not in ('approve', 'reject'):
        return jsonify({'error': "Decision must be 'approve' or 'reject'."}), 400

    req.status = 'approved' if decision == 'approve' else 'rejected'
    req.reviewed_by_id = current_user.id
    req.review_notes = (data.get('notes') or '').strip() or None
    req.reviewed_at = datetime.now(timezone.utc)

    if req.status == 'approved':
        year = req.start_date.year
        bal = LeaveBalance.query.filter_by(
            employee_id=req.employee_id, leave_type_id=req.leave_type_id, year=year
        ).first()
        if bal:
            bal.used_days = (bal.used_days or Decimal('0.0')) + req.total_days

    db.session.commit()
    AuditService.log_event(
        action=f"LEAVE_REQUEST_{req.status.upper()}",
        actor=current_user,
        company_id=company_id,
        entity_type="leave_request",
        entity_id=req.id,
        details={'days': float(req.total_days)}
    )
    return jsonify({'message': f'Leave request {req.status}.', 'leave_request': req.to_dict()}), 200

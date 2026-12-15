import csv
import io
from datetime import datetime, timezone, date
from decimal import Decimal
from flask import Blueprint, request, jsonify, Response
from flask_login import current_user
from app.models.base import db
from app.models.enums import UserRole, PayrollStatus, PaymentStatus, AuditOutcome
from app.models.payroll import (
    SalaryComponent, PayrollPeriod, PayrollEntry, PayrollAdjustment,
    Payslip, PaymentStatusRecord
)
from app.models.financial import SalaryStructure, EmployeeSalaryRecord, EmployeeBankDetail
from app.models.employee import Employee
from app.services.payroll_service import PayrollService, to_money
from app.services.audit_service import AuditService
from app.utils.decorators import auth_required, permission_required, employee_required
from app.utils.sanitization import sanitize_csv_cell

payroll_bp = Blueprint('payroll', __name__, url_prefix='/api/payroll')

# =====================================================================
# SALARY COMPONENTS (Strictly Accountant / Authorized Financial Scope)
# =====================================================================

@payroll_bp.route('/components', methods=['GET'])
@permission_required('payroll.read')
def get_components():
    """Lists company salary components."""
    company_id = current_user.primary_company_id
    components = SalaryComponent.query.filter_by(company_id=company_id).order_by(SalaryComponent.name.asc()).all()
    return jsonify({'components': [c.to_dict() for c in components]}), 200


@payroll_bp.route('/components', methods=['POST'])
@permission_required('payroll.process')
def create_component():
    """Creates a salary allowance or deduction component."""
    data = request.get_json() or {}
    company_id = current_user.primary_company_id

    name = (data.get('name') or '').strip()
    c_type = data.get('type', 'allowance')  # 'allowance', 'deduction'
    is_taxable = bool(data.get('is_taxable', True))
    is_percentage = bool(data.get('is_percentage', False))
    default_amount = to_money(data.get('default_amount', 0))
    percentage_value = to_money(data.get('percentage_value', 0))

    if not name:
        return jsonify({'error': 'Component name is required.'}), 400

    if SalaryComponent.query.filter_by(company_id=company_id, name=name).first():
        return jsonify({'error': f"Component '{name}' already exists in your company."}), 409

    comp = SalaryComponent(
        company_id=company_id,
        name=name,
        type=c_type,
        is_taxable=is_taxable,
        is_percentage=is_percentage,
        default_amount=default_amount,
        percentage_value=percentage_value
    )
    db.session.add(comp)
    db.session.commit()

    AuditService.log_event(
        action="SALARY_COMPONENT_CREATED",
        actor=current_user,
        company_id=company_id,
        entity_type="salary_component",
        entity_id=comp.id,
        details={'name': name, 'type': c_type}
    )

    return jsonify({'message': f"Component '{name}' created.", 'component': comp.to_dict()}), 201


@payroll_bp.route('/components/<int:comp_id>', methods=['DELETE'])
@permission_required('payroll.process')
def delete_component(comp_id: int):
    """Deletes a salary component."""
    company_id = current_user.primary_company_id
    comp = SalaryComponent.query.filter_by(id=comp_id, company_id=company_id).first()
    if not comp:
        return jsonify({'error': 'Component not found.'}), 404

    name = comp.name
    db.session.delete(comp)
    db.session.commit()

    AuditService.log_event(
        action="SALARY_COMPONENT_DELETED",
        actor=current_user,
        company_id=company_id,
        entity_type="salary_component",
        entity_id=comp_id,
        details={'name': name}
    )

    return jsonify({'message': f"Component '{name}' removed."}), 200


# =====================================================================
# PAYROLL PERIODS
# =====================================================================

@payroll_bp.route('/periods', methods=['GET'])
@permission_required('payroll.read')
def get_periods():
    """Lists payroll periods for company."""
    company_id = current_user.primary_company_id
    periods = PayrollPeriod.query.filter_by(company_id=company_id).order_by(PayrollPeriod.id.desc()).all()
    return jsonify({'periods': [p.to_dict() for p in periods]}), 200


@payroll_bp.route('/periods', methods=['POST'])
@permission_required('payroll.process')
def create_period():
    """Creates a new payroll period in Draft status."""
    data = request.get_json() or {}
    company_id = current_user.primary_company_id

    period_name = (data.get('period_name') or data.get('name') or '').strip()
    start_date_str = data.get('start_date')
    end_date_str = data.get('end_date')

    if not period_name or not start_date_str or not end_date_str:
        return jsonify({'error': 'Period name, start date, and end date are required.'}), 400

    try:
        start_date = datetime.strptime(start_date_str, '%Y-%m-%d').date()
        end_date = datetime.strptime(end_date_str, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'error': 'Dates must be in YYYY-MM-DD format.'}), 400

    if start_date >= end_date:
        return jsonify({'error': 'Start date must be strictly before end date.'}), 400

    if PayrollPeriod.query.filter_by(company_id=company_id, period_name=period_name).first():
        return jsonify({'error': f"Payroll period '{period_name}' already exists in your company."}), 409

    period = PayrollPeriod(
        company_id=company_id,
        period_name=period_name,
        start_date=start_date,
        end_date=end_date,
        status=PayrollStatus.DRAFT.value
    )
    db.session.add(period)
    db.session.commit()

    AuditService.log_event(
        action="PAYROLL_PERIOD_CREATED",
        actor=current_user,
        company_id=company_id,
        entity_type="payroll_period",
        entity_id=period.id,
        details={'period_name': period_name}
    )

    return jsonify({'message': f"Payroll period '{period_name}' created.", 'period': period.to_dict()}), 201


@payroll_bp.route('/periods/<int:period_id>', methods=['GET'])
@permission_required('payroll.read')
def get_period_details(period_id: int):
    """Retrieves period details and its calculated entries."""
    company_id = current_user.primary_company_id
    period = PayrollPeriod.query.filter_by(id=period_id, company_id=company_id).first()
    if not period:
        return jsonify({'error': 'Payroll period not found.'}), 404

    entries = period.entries.order_by(PayrollEntry.id.asc()).all()
    return jsonify({
        'period': period.to_dict(),
        'entries': [e.to_dict() for e in entries]
    }), 200


@payroll_bp.route('/periods/<int:period_id>/calculate', methods=['POST'])
@permission_required('payroll.process')
def calculate_period(period_id: int):
    """Executes decimal-safe payroll calculation for period."""
    company_id = current_user.primary_company_id
    period = PayrollPeriod.query.filter_by(id=period_id, company_id=company_id).first()
    if not period:
        return jsonify({'error': 'Payroll period not found.'}), 404

    res = PayrollService.calculate_period(period.id, user=current_user)
    return jsonify(res), (200 if res['success'] else 400)


@payroll_bp.route('/periods/<int:period_id>/transition', methods=['POST'])
@permission_required('payroll.process')
def transition_period(period_id: int):
    """
    Transitions period status through lifecycle:
    Draft -> Calculated -> Review -> Approved -> Processed -> Finalized
    Approval, Processing & Finalization require payroll.approve permission.
    """
    company_id = current_user.primary_company_id
    period = PayrollPeriod.query.filter_by(id=period_id, company_id=company_id).first()
    if not period:
        return jsonify({'error': 'Payroll period not found.'}), 404

    data = request.get_json() or {}
    target_status = (data.get('target_status') or '').strip().lower()

    if target_status in [PayrollStatus.APPROVED.value, PayrollStatus.PROCESSED.value, PayrollStatus.FINALIZED.value]:
        if not current_user.has_permission('payroll.approve'):
            return jsonify({'error': f"Authorizing payroll to '{target_status}' requires payroll.approve permission."}), 403

    res = PayrollService.transition_status(period.id, target_status, user=current_user)
    return jsonify(res), (200 if res['success'] else 400)


# =====================================================================
# PAYROLL ENTRIES & ADJUSTMENTS
# =====================================================================

@payroll_bp.route('/entries/<int:entry_id>/adjustments', methods=['POST'])
@permission_required('payroll.process')
def add_adjustment(entry_id: int):
    """Adds a manual allowance or deduction adjustment to an entry."""
    entry = PayrollEntry.query.get(entry_id)
    if not entry or entry.company_id != current_user.primary_company_id:
        return jsonify({'error': 'Payroll entry not found.'}), 404

    if entry.payroll_period.status == PayrollStatus.FINALIZED.value:
        return jsonify({'error': 'Cannot add adjustments to a finalized payroll period.'}), 400

    data = request.get_json() or {}
    name = (data.get('component_name') or '').strip()
    amount = to_money(data.get('amount', 0))
    adj_type = data.get('type', 'addition')
    reason = (data.get('reason') or '').strip()

    if not name or amount <= Decimal('0.00'):
        return jsonify({'error': 'Valid component name and positive adjustment amount required.'}), 400

    adj = PayrollAdjustment(
        payroll_entry_id=entry.id,
        component_name=name,
        amount=amount,
        type=adj_type,
        reason=reason or None
    )
    db.session.add(adj)

    # Recompute entry gross and net
    if adj_type == 'addition':
        entry.total_allowances += amount
        entry.gross_salary += amount
        entry.net_salary += amount
    else:
        entry.total_deductions += amount
        entry.net_salary = max(Decimal('0.00'), entry.net_salary - amount)

    db.session.commit()

    return jsonify({
        'message': f"Adjustment '{name}' added.",
        'entry': entry.to_dict(),
        'adjustment': adj.to_dict()
    }), 201


@payroll_bp.route('/entries/<int:entry_id>/payment', methods=['POST'])
@permission_required('payroll.approve')
def record_payment(entry_id: int):
    """Records an actual authorized payment status confirmation (payment_initiated, payment_confirmed, paid, etc.)."""
    entry = PayrollEntry.query.get(entry_id)
    if not entry or entry.company_id != current_user.primary_company_id:
        return jsonify({'error': 'Payroll entry not found.'}), 404

    data = request.get_json() or {}
    status = (data.get('status') or PaymentStatus.CONFIRMED.value).strip().lower()
    method = (data.get('method') or 'Bank Transfer').strip()
    reference = (data.get('reference') or '').strip()
    notes = (data.get('notes') or '').strip()

    res = PayrollService.record_payment_status(
        entry_id=entry.id,
        status=status,
        method=method,
        reference=reference or None,
        notes=notes or None,
        user=current_user
    )
    return jsonify(res), (200 if res['success'] else 400)


@payroll_bp.route('/entries/<int:entry_id>/status', methods=['POST'])
@permission_required('payroll.process')
def update_entry_status(entry_id: int):
    """Transitions individual payroll entry status (submitted, approved, processed, finalized)."""
    entry = PayrollEntry.query.get(entry_id)
    if not entry or entry.company_id != current_user.primary_company_id:
        return jsonify({'error': 'Payroll entry not found.'}), 404

    data = request.get_json() or {}
    new_status = (data.get('status') or '').strip().lower()

    if new_status not in [PayrollStatus.DRAFT.value, PayrollStatus.CALCULATED.value, 'submitted', PayrollStatus.APPROVED.value, PayrollStatus.PROCESSED.value, PayrollStatus.FINALIZED.value]:
        return jsonify({'error': f"Invalid status '{new_status}'."}), 400

    if new_status in [PayrollStatus.APPROVED.value, PayrollStatus.PROCESSED.value, PayrollStatus.FINALIZED.value]:
        if not (current_user.has_permission('payroll.approve') or current_user.has_permission('payslip.generate')):
            return jsonify({'error': f"Status transition to '{new_status}' requires payroll.approve or payslip.generate permission."}), 403

    entry.status = new_status

    # If finalized, generate or update associated Payslip record
    if new_status == PayrollStatus.FINALIZED.value:
        payslip = Payslip.query.filter_by(payroll_entry_id=entry.id).first()
        if not payslip:
            period = entry.payroll_period
            payslip_num = f"PAY-{entry.company_id:04d}-{entry.payroll_period_id:03d}-{entry.employee_id:04d}"
            breakdown = {
                'base_pay': float(entry.base_pay),
                'allowances': float(entry.total_allowances),
                'deductions': float(entry.total_deductions),
                'gross_salary': float(entry.gross_salary),
                'net_salary': float(entry.net_salary),
                'currency': entry.currency,
                'period_start': period.start_date.isoformat() if period else None,
                'period_end': period.end_date.isoformat() if period else None
            }
            payslip = Payslip(
                payroll_entry_id=entry.id,
                employee_id=entry.employee_id,
                company_id=entry.company_id,
                payslip_number=payslip_num,
                issue_date=date.today(),
                gross_amount=entry.gross_salary,
                net_amount=entry.net_salary,
                currency=entry.currency,
                breakdown_json=breakdown,
                status='issued'
            )
            db.session.add(payslip)

    db.session.commit()

    AuditService.log_event(
        action=f"PAYROLL_ENTRY_{new_status.upper()}",
        actor=current_user,
        company_id=entry.company_id,
        entity_type="payroll_entry",
        entity_id=entry.id,
        details={'status': new_status, 'payslip_number': entry.payslip_number}
    )

    return jsonify({
        'message': f"Entry {entry.payslip_number or entry.id} status changed to {new_status}.",
        'entry': entry.to_dict()
    }), 200


@payroll_bp.route('/entries/<int:entry_id>', methods=['PUT'])
@permission_required('payroll.process')
def update_entry(entry_id: int):
    """
    Updates base salary, allowances, deductions, and notes on a payroll entry.
    Restricted if the parent period is finalized.
    """
    entry = PayrollEntry.query.get(entry_id)
    if not entry or entry.company_id != current_user.primary_company_id:
        return jsonify({'error': 'Payroll entry not found.'}), 404

    if entry.payroll_period.status == PayrollStatus.FINALIZED.value or entry.status == PayrollStatus.FINALIZED.value:
        return jsonify({'error': 'Cannot edit an entry belonging to a finalized payroll period.'}), 400

    data = request.get_json() or {}
    if 'base_salary' in data:
        entry.base_pay = to_money(data['base_salary'])
    elif 'base_pay' in data:
        entry.base_pay = to_money(data['base_pay'])
    if 'allowances' in data:
        entry.total_allowances = to_money(data['allowances'])
    if 'deductions' in data:
        entry.total_deductions = to_money(data['deductions'])
    if 'notes' in data:
        entry.notes = (data['notes'] or '').strip()

    entry.gross_salary = entry.base_pay + entry.total_allowances
    entry.net_salary = max(Decimal('0.00'), entry.gross_salary - entry.total_deductions)

    db.session.commit()

    AuditService.log_event(
        action="PAYROLL_ENTRY_UPDATED",
        actor=current_user,
        company_id=entry.company_id,
        entity_type="payroll_entry",
        entity_id=entry.id,
        details={'gross_salary': float(entry.gross_salary), 'net_salary': float(entry.net_salary)}
    )

    return jsonify({
        'message': f"Payroll entry {entry.payslip_number or entry.id} updated successfully.",
        'entry': entry.to_dict()
    }), 200


@payroll_bp.route('/entries/<int:entry_id>', methods=['DELETE'])
@permission_required('payroll.process')
def delete_entry(entry_id: int):
    """Deletes an unfinalized payroll entry."""
    entry = PayrollEntry.query.get(entry_id)
    if not entry or entry.company_id != current_user.primary_company_id:
        return jsonify({'error': 'Payroll entry not found.'}), 404

    if entry.payroll_period.status == PayrollStatus.FINALIZED.value:
        return jsonify({'error': 'Cannot delete entries in a finalized payroll period.'}), 400

    db.session.delete(entry)
    db.session.commit()

    AuditService.log_event(
        action="PAYROLL_ENTRY_DELETED",
        actor=current_user,
        company_id=entry.company_id,
        entity_type="payroll_entry",
        entity_id=entry_id,
        details={'payslip_number': entry.payslip_number}
    )

    return jsonify({'message': f"Payroll entry {entry.payslip_number or entry_id} deleted."}), 200


# =====================================================================
# PAYSLIPS
# =====================================================================

@payroll_bp.route('/payslips', methods=['GET'])
@auth_required
def get_payslips():
    """
    Lists payslips with strict ownership & financial access control:
    - Employee: strictly views only their own payslips.
    - Accountant / explicit `payslip.read` holder: views company payslips with pagination.
    - HR Manager, unprivileged Company Admin, Super Admin: 403 Forbidden.
    """
    if current_user.role == UserRole.SUPER_ADMIN.value:
        return jsonify({'error': 'Tenant privacy shield: Super Admin cannot access payslips.'}), 403

    company_id = current_user.primary_company_id
    page = int(request.args.get('page', 1))
    per_page = min(int(request.args.get('per_page', 20)), 100)

    query = Payslip.query.filter_by(company_id=company_id)

    if current_user.role == UserRole.EMPLOYEE.value:
        emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
        if not emp:
            emp = Employee.query.filter_by(company_id=company_id, email=current_user.email).first()
        if emp:
            query = query.filter_by(employee_id=emp.id)
        else:
            return jsonify({'payslips': [], 'total': 0, 'page': 1, 'per_page': per_page}), 200
    elif not (current_user.has_permission('payslip.read') or current_user.has_permission('payroll.read')):
        AuditService.log_event(
            action="PAYSLIP_ACCESS_DENIED",
            actor=current_user,
            company_id=company_id,
            outcome=AuditOutcome.DENIED.value,
            error_category="FORBIDDEN_FINANCIAL_ACCESS",
            details={'required_permission': 'payslip.read', 'user_role': current_user.role}
        )
        return jsonify({'error': 'Payslip permission required: payslip.read.', 'code': 'FORBIDDEN'}), 403

    total = query.count()
    slips = query.order_by(Payslip.id.desc()).offset((page - 1) * per_page).limit(per_page).all()

    return jsonify({
        'payslips': [s.to_dict() for s in slips],
        'total': total,
        'page': page,
        'per_page': per_page
    }), 200


@payroll_bp.route('/payslips/<int:slip_id>', methods=['GET'])
@auth_required
def get_payslip(slip_id: int):
    """Retrieves an individual payslip with strict ownership or Accountant permission check."""
    if current_user.role == UserRole.SUPER_ADMIN.value:
        return jsonify({'error': 'Tenant privacy shield: Super Admin cannot access payslips.'}), 403

    company_id = current_user.primary_company_id
    slip = Payslip.query.filter_by(id=slip_id, company_id=company_id).first()
    if not slip:
        return jsonify({'error': 'Payslip not found.'}), 404

    if current_user.role == UserRole.EMPLOYEE.value:
        emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
        if not emp or slip.employee_id != emp.id:
            return jsonify({'error': 'Access denied: You can only view your own payslips.'}), 403
    elif not (current_user.has_permission('payslip.read') or current_user.has_permission('payroll.read')):
        return jsonify({'error': 'Payslip permission required: payslip.read.', 'code': 'FORBIDDEN'}), 403

    AuditService.log_event(
        action="PAYSLIP_ACCESSED",
        actor=current_user,
        company_id=company_id,
        entity_type="payslip",
        entity_id=slip.id,
        details={'payslip_number': slip.payslip_number}
    )
    return jsonify({'payslip': slip.to_dict()}), 200


# =====================================================================
# SALARY STRUCTURES, EXPORTS & EMPLOYEE SELF-SERVICE FINANCIAL PORTAL
# =====================================================================

@payroll_bp.route('/structures', methods=['GET', 'POST'])
@auth_required
def manage_salary_structures():
    """Lists or configures company salary structures and effective-dated statutory policies."""
    company_id = current_user.primary_company_id
    if request.method == 'GET':
        if not current_user.has_permission('payroll.read'):
            return jsonify({'error': 'Permission denied: payroll.read required.'}), 403
        structs = SalaryStructure.query.filter_by(company_id=company_id, is_active=True).order_by(SalaryStructure.id.desc()).all()
        return jsonify({'structures': [s.to_dict() for s in structs]}), 200

    if not current_user.has_permission('payroll.process'):
        return jsonify({'error': 'Permission denied: payroll.process required.'}), 403

    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    if not name:
        return jsonify({'error': 'Structure name is required.'}), 400
    if SalaryStructure.query.filter_by(company_id=company_id, name=name).first():
        return jsonify({'error': f"Salary structure '{name}' already exists."}), 409

    eff_date = None
    if data.get('effective_from'):
        try:
            eff_date = datetime.strptime(data['effective_from'][:10], '%Y-%m-%d').date()
        except ValueError:
            return jsonify({'error': 'effective_from must be YYYY-MM-DD.'}), 400

    struct = SalaryStructure(
        company_id=company_id,
        name=name,
        currency=(data.get('currency') or 'INR').upper()[:10],
        pay_frequency=(data.get('pay_frequency') or 'monthly').lower(),
        statutory_rules_json=data.get('statutory_rules') if isinstance(data.get('statutory_rules'), dict) else {},
        effective_from=eff_date,
    )
    db.session.add(struct)
    db.session.commit()
    return jsonify({'message': 'Salary structure saved.', 'structure': struct.to_dict()}), 201


@payroll_bp.route('/export/csv', methods=['GET'])
@permission_required('payroll.export')
def export_payroll_csv():
    """Exports authorized payroll period entries with CSV formula protection and financial audit log."""
    company_id = current_user.primary_company_id
    period_id = request.args.get('period_id', type=int)

    query = PayrollEntry.query.filter_by(company_id=company_id)
    if period_id:
        query = query.filter_by(payroll_period_id=period_id)
    entries = query.order_by(PayrollEntry.id.asc()).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['Period', 'Employee ID', 'Employee Name', 'Base Pay', 'Allowances', 'Deductions', 'Gross Salary', 'Net Salary', 'Currency', 'Status'])
    for e in entries:
        writer.writerow([
            sanitize_csv_cell(e.payroll_period.period_name if e.payroll_period else ''),
            sanitize_csv_cell(e.employee.employee_id_number if e.employee else ''),
            sanitize_csv_cell(e.employee.full_name if e.employee else ''),
            sanitize_csv_cell(float(e.base_pay or 0)),
            sanitize_csv_cell(float(e.total_allowances or 0)),
            sanitize_csv_cell(float(e.total_deductions or 0)),
            sanitize_csv_cell(float(e.gross_salary or 0)),
            sanitize_csv_cell(float(e.net_salary or 0)),
            sanitize_csv_cell(e.currency),
            sanitize_csv_cell(e.status),
        ])

    AuditService.log_event(
        action="PAYROLL_EXPORT_CSV",
        actor=current_user,
        company_id=company_id,
        entity_type="payroll_period",
        entity_id=period_id or 0,
        details={'exported_entries': len(entries)}
    )
    return Response(
        output.getvalue(),
        mimetype='text/csv',
        headers={'Content-Disposition': f'attachment;filename=payroll_export_{date.today().isoformat()}.csv'}
    )


@payroll_bp.route('/my-salary', methods=['GET'])
@employee_required
def get_my_salary_info():
    """Self-service endpoint for authenticated user to view strictly their own salary & bank status."""
    company_id = current_user.primary_company_id
    emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
    if not emp:
        emp = Employee.query.filter_by(company_id=company_id, email=current_user.email).first()
    if not emp:
        return jsonify({'salary': None, 'bank_details': None, 'history': []}), 200

    history = EmployeeSalaryRecord.query.filter_by(company_id=company_id, employee_id=emp.id).order_by(EmployeeSalaryRecord.effective_from.desc()).all()
    bank = EmployeeBankDetail.query.filter_by(company_id=company_id, employee_id=emp.id).first()
    return jsonify({
        'salary': {
            'employee_id': emp.id,
            'employee_id_number': emp.employee_id_number,
            'base_salary': float(emp.base_salary or 0),
            'currency': emp.currency,
        },
        'history': [h.to_dict() for h in history],
        'bank_details': bank.to_dict(include_unmasked=False) if bank else None,
    }), 200

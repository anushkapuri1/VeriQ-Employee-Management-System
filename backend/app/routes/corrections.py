from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from flask_login import current_user
from app.models.base import db
from app.models.enums import UserRole, CorrectionStatus
from app.models.employee import Employee
from app.models.correction_request import EmployeeCorrectionRequest
from app.services.audit_service import AuditService
from app.utils.decorators import auth_required, hr_manager_required

corrections_bp = Blueprint('corrections', __name__, url_prefix='/api/corrections')

@corrections_bp.route('', methods=['GET'])
@auth_required
def get_corrections():
    """Lists correction requests. Scoped by role and company."""
    company_id = current_user.primary_company_id
    page = int(request.args.get('page', 1))
    per_page = min(int(request.args.get('per_page', 20)), 100)
    status = request.args.get('status', '').strip()

    query = EmployeeCorrectionRequest.query.filter_by(company_id=company_id)

    # If regular employee, only view their own requests
    if current_user.role == UserRole.EMPLOYEE.value:
        query = query.filter_by(requested_by_user_id=current_user.id)

    if status:
        query = query.filter_by(status=status)

    total = query.count()
    requests_list = query.order_by(EmployeeCorrectionRequest.id.desc()).offset((page - 1) * per_page).limit(per_page).all()
    corrections_data = [r.to_dict() for r in requests_list]

    return jsonify({
        'corrections': corrections_data,
        'correction_requests': corrections_data,
        'total': total,
        'page': page,
        'per_page': per_page
    }), 200


@corrections_bp.route('', methods=['POST'])
@auth_required
def submit_correction():
    """Employee submits a correction request for their personal data."""
    data = request.get_json() or {}
    company_id = current_user.primary_company_id

    field_name = (data.get('field_name') or '').strip()
    proposed_value = (data.get('proposed_value') or '').strip()
    reason = (data.get('reason') or '').strip()

    if not field_name or not proposed_value or not reason:
        return jsonify({'error': 'Field name, proposed value, and reason are required.'}), 400

    # Find employee profile
    employee = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
    if not employee:
        employee = Employee.query.filter_by(company_id=company_id, email=current_user.email).first()

    if not employee:
        return jsonify({'error': 'No linked employee profile found to submit correction.'}), 404

    # Current value
    current_value = str(getattr(employee, field_name, ''))

    req = EmployeeCorrectionRequest(
        company_id=company_id,
        employee_id=employee.id,
        requested_by_user_id=current_user.id,
        field_name=field_name,
        current_value=current_value,
        proposed_value=proposed_value,
        reason=reason,
        status=CorrectionStatus.PENDING.value
    )
    db.session.add(req)
    db.session.commit()

    AuditService.log_event(
        action="CORRECTION_REQUESTED",
        actor=current_user,
        company_id=company_id,
        entity_type="employee_correction_request",
        entity_id=req.id,
        details={'field_name': field_name, 'proposed_value': proposed_value}
    )

    return jsonify({
        'message': 'Correction request submitted for HR review.',
        'correction_request': req.to_dict()
    }), 201


@corrections_bp.route('/<int:req_id>/review', methods=['POST'])
@hr_manager_required
def review_correction(req_id: int):
    """
    HR Manager or Company Admin reviews a correction request.
    If approved, automatically applies the change to the Employee record.
    """
    company_id = current_user.primary_company_id
    req_item = EmployeeCorrectionRequest.query.filter_by(id=req_id, company_id=company_id).first()
    if not req_item:
        return jsonify({'error': 'Correction request not found.'}), 404

    if req_item.status != CorrectionStatus.PENDING.value:
        return jsonify({'error': f'Correction request has already been {req_item.status}.'}), 400

    data = request.get_json() or {}
    decision = (data.get('decision') or '').strip().lower()  # 'approved' or 'rejected'
    notes = (data.get('notes') or '').strip()

    if decision not in ['approved', 'rejected']:
        return jsonify({'error': "Decision must be 'approved' or 'rejected'."}), 400

    now = datetime.now(timezone.utc)
    req_item.status = decision
    req_item.reviewer_id = current_user.id
    req_item.review_notes = notes or None
    req_item.reviewed_at = now

    # If approved, update the employee record
    if decision == 'approved':
        emp = req_item.employee
        if hasattr(emp, req_item.field_name):
            setattr(emp, req_item.field_name, req_item.proposed_value)
            emp.updated_at = now

    db.session.commit()

    AuditService.log_event(
        action=f"CORRECTION_REVIEW_{decision.upper()}",
        actor=current_user,
        company_id=company_id,
        entity_type="employee_correction_request",
        entity_id=req_item.id,
        details={'decision': decision, 'field_name': req_item.field_name}
    )

    return jsonify({
        'message': f"Correction request marked as {decision}.",
        'correction_request': req_item.to_dict()
    }), 200


@corrections_bp.route('/<int:req_id>/cancel', methods=['POST', 'DELETE'])
@corrections_bp.route('/<int:req_id>', methods=['DELETE'])
@auth_required
def cancel_correction(req_id: int):
    """Cancels a pending correction request."""
    company_id = current_user.primary_company_id
    req_item = EmployeeCorrectionRequest.query.filter_by(id=req_id, company_id=company_id).first()
    if not req_item:
        return jsonify({'error': 'Correction request not found.'}), 404

    if current_user.role == UserRole.EMPLOYEE.value and req_item.requested_by_user_id != current_user.id:
        return jsonify({'error': 'Access denied: You can only cancel your own requests.'}), 403

    if req_item.status != CorrectionStatus.PENDING.value:
        return jsonify({'error': f"Cannot cancel a request that is already {req_item.status}."}), 400

    db.session.delete(req_item)
    db.session.commit()

    AuditService.log_event(
        action="CORRECTION_CANCELLED",
        actor=current_user,
        company_id=company_id,
        entity_type="employee_correction_request",
        entity_id=req_id,
        details={'field_name': req_item.field_name}
    )

    return jsonify({'message': 'Correction request cancelled successfully.'}), 200

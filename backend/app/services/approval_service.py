from datetime import datetime, timezone, date
from decimal import Decimal
from app.models.base import db
from app.models.enums import UserRole, ApprovalStatus, ApprovalCategory, EmploymentStatus, AuditOutcome
from app.models.approval import ApprovalRequest, ApprovalRequestHistory, ApprovalPolicy
from app.models.employee import Employee
from app.models.financial import EmployeeSalaryRecord, EmployeeBankDetail
from app.models.department import Department
from app.models.notification import Notification
from app.models.user import User
from app.services.audit_service import AuditService

class ApprovalService:
    @classmethod
    def is_approval_required(cls, company_id: int, category: str) -> bool:
        """Checks if a specific category requires Company Admin approval."""
        policy = ApprovalPolicy.query.filter_by(company_id=company_id, category=category).first()
        if policy:
            return policy.requires_approval
        # Default policy: sensitive workforce operations require approval
        return True

    @classmethod
    def create_request(cls, company_id: int, requester, category: str, entity_type: str,
                       title: str, proposed_values: dict, current_values: dict = None,
                       entity_id: int = None, description: str = None) -> ApprovalRequest:
        """Creates a pending approval request for Company Admin review."""
        req = ApprovalRequest(
            company_id=company_id,
            requester_id=requester.id,
            category=category,
            entity_type=entity_type,
            entity_id=entity_id,
            title=title,
            description=description,
            current_values=current_values,
            proposed_values=proposed_values,
            status=ApprovalStatus.PENDING.value
        )
        db.session.add(req)
        db.session.flush()

        # Add history entry
        hist = ApprovalRequestHistory(
            approval_request_id=req.id,
            actor_id=requester.id,
            action="submitted",
            notes=f"Change submitted by {requester.full_name} ({requester.role})"
        )
        db.session.add(hist)

        # Notify company admins and owners
        from app.models.company import CompanyMembership
        admins = CompanyMembership.query.filter(
            CompanyMembership.company_id == company_id,
            CompanyMembership.role.in_([UserRole.COMPANY_ADMIN.value, UserRole.COMPANY_OWNER.value]),
            CompanyMembership.is_active == True
        ).all()
        for a in admins:
            notif = Notification(
                user_id=a.user_id,
                title="Action Required: Change Approval",
                message=f"{requester.full_name} submitted a request: '{title}'.",
                type="info"
            )
            db.session.add(notif)

        # Redact raw banking credentials before writing audit history
        def _redact_fin(d):
            if not isinstance(d, dict):
                return d
            clean = dict(d)
            for k in ('account_number', 'routing_or_ifsc', 'ifsc', 'routing_number'):
                if k in clean and clean[k]:
                    v = str(clean[k])
                    clean[k] = f"XXXX{v[-4:]}" if len(v) >= 4 else "XXXX"
            return clean

        # Company Audit Trail logging
        AuditService.log_event(
            action="HR_CHANGE_SUBMITTED",
            actor=requester,
            company_id=company_id,
            entity_type=entity_type,
            entity_id=entity_id or req.id,
            outcome=AuditOutcome.SUCCESS.value,
            details={
                'approval_request_id': req.id,
                'category': category,
                'title': title,
                'proposed_values': _redact_fin(proposed_values),
                'current_values': _redact_fin(current_values)
            }
        )

        db.session.commit()
        return req

    @classmethod
    def approve_request(cls, request_id: int, reviewer, review_notes: str = None) -> dict:
        """Company Admin approves the pending change and applies it transactionally."""
        req = db.session.get(ApprovalRequest, request_id)
        if not req:
            return {'success': False, 'message': 'Approval request not found.', 'code': 404}

        if req.company_id != reviewer.primary_company_id or (
            reviewer.role not in (UserRole.COMPANY_ADMIN.value, UserRole.COMPANY_OWNER.value)
            and not reviewer.has_permission('approvals.decide')
        ):
            return {'success': False, 'message': 'Only Company Admin or Owner can approve change requests.', 'code': 403}

        # Prevent unauthorized self-approval if admin somehow submitted as requester
        if req.requester_id == reviewer.id:
            return {'success': False, 'message': 'Unauthorized self-approval: Requesters cannot approve their own requests.', 'code': 403}

        # Prevent double-processing
        if req.status != ApprovalStatus.PENDING.value:
            return {'success': False, 'message': f"Request has already been processed (Current status: {req.status}).", 'code': 400}

        now = datetime.now(timezone.utc)
        proposed = req.proposed_values or {}

        try:
            # Apply changes based on entity_type and category
            if req.entity_type == 'employee':
                if req.category == ApprovalCategory.EMPLOYEE_CREATION.value or not req.entity_id:
                    # New employee approval
                    emp = Employee.query.filter_by(id=req.entity_id, company_id=req.company_id).first()
                    if emp:
                        emp.is_approved = True
                        emp.employment_status = EmploymentStatus.ACTIVE.value
                    else:
                        return {'success': False, 'message': 'Target employee record not found for activation.', 'code': 404}
                else:
                    # Update existing employee
                    emp = Employee.query.filter_by(id=req.entity_id, company_id=req.company_id).first()
                    if not emp:
                        return {'success': False, 'message': 'Target employee record not found.', 'code': 404}

                    if 'first_name' in proposed:
                        emp.first_name = proposed['first_name']
                    if 'last_name' in proposed:
                        emp.last_name = proposed['last_name']
                    if 'email' in proposed:
                        emp.email = proposed['email']
                    if 'phone' in proposed:
                        emp.phone = proposed['phone']
                    if 'department_id' in proposed:
                        emp.department_id = proposed['department_id']
                    if 'employment_status' in proposed or 'status' in proposed:
                        emp.employment_status = proposed.get('employment_status') or proposed.get('status')
                    if 'base_salary' in proposed or 'salary' in proposed:
                        val = proposed.get('base_salary') if proposed.get('base_salary') is not None else proposed.get('salary')
                        new_sal = Decimal(str(val))
                        emp.base_salary = new_sal
                        EmployeeSalaryRecord.query.filter_by(company_id=req.company_id, employee_id=emp.id, is_current=True).update({'is_current': False})
                        db.session.add(EmployeeSalaryRecord(
                            company_id=req.company_id,
                            employee_id=emp.id,
                            base_salary=new_sal,
                            currency=proposed.get('currency') or emp.currency or 'INR',
                            effective_from=date.today(),
                            is_current=True,
                            approval_request_id=req.id,
                            approved_by_id=reviewer.id,
                            notes=review_notes or 'Approved salary change'
                        ))
                    if 'currency' in proposed:
                        emp.currency = proposed['currency']
                    if 'designation' in proposed:
                        emp.designation = proposed['designation']
                    if 'employment_type' in proposed:
                        emp.employment_type = proposed['employment_type']
                    if 'location_id' in proposed:
                        emp.location_id = proposed['location_id'] or None
                    if 'reporting_manager_id' in proposed:
                        emp.reporting_manager_id = proposed['reporting_manager_id'] or None
                    if 'custom_fields' in proposed and isinstance(proposed['custom_fields'], dict):
                        cf = dict(emp.custom_fields_json or {})
                        cf.update(proposed['custom_fields'])
                        emp.custom_fields_json = cf
                    emp.updated_at = now
            elif req.entity_type == 'bank_detail':
                emp = Employee.query.filter_by(id=req.entity_id, company_id=req.company_id).first()
                if not emp:
                    return {'success': False, 'message': 'Target employee record not found.', 'code': 404}
                bank = EmployeeBankDetail.query.filter_by(company_id=req.company_id, employee_id=emp.id).first()
                if not bank:
                    bank = EmployeeBankDetail(company_id=req.company_id, employee_id=emp.id)
                    db.session.add(bank)
                bank.account_holder_name = proposed.get('account_holder_name') or emp.full_name
                bank.bank_name = proposed.get('bank_name') or bank.bank_name or 'Primary Bank'
                bank.account_type = proposed.get('account_type') or 'checking'
                bank.currency = proposed.get('currency') or emp.currency or 'INR'
                bank.is_verified = True
                bank.updated_by_id = reviewer.id
                if proposed.get('account_number') and proposed.get('routing_or_ifsc'):
                    bank.set_sensitive_fields(proposed['account_number'], proposed['routing_or_ifsc'])

            req.status = ApprovalStatus.APPROVED.value
            req.reviewer_id = reviewer.id
            req.review_notes = review_notes or 'Approved by Company Administrator'
            req.reviewed_at = now
            req.updated_at = now

            # History entry
            hist = ApprovalRequestHistory(
                approval_request_id=req.id,
                actor_id=reviewer.id,
                action="approved",
                notes=review_notes or "Approved by Company Admin"
            )
            db.session.add(hist)

            # In-app notification to requester (HR Manager)
            notif = Notification(
                user_id=req.requester_id,
                title="Change Request Approved",
                message=f"Your request '{req.title}' has been approved by Company Admin.",
                type="success"
            )
            db.session.add(notif)

            # Audit events
            AuditService.log_event(
                action="HR_CHANGE_APPROVED",
                actor=reviewer,
                company_id=req.company_id,
                entity_type=req.entity_type,
                entity_id=req.entity_id,
                outcome=AuditOutcome.SUCCESS.value,
                details={
                    'approval_request_id': req.id,
                    'requester_id': req.requester_id,
                    'notes': review_notes
                }
            )

            AuditService.log_event(
                action="HR_CHANGE_APPLIED",
                actor=reviewer,
                company_id=req.company_id,
                entity_type=req.entity_type,
                entity_id=req.entity_id,
                outcome=AuditOutcome.SUCCESS.value,
                details={
                    'approval_request_id': req.id,
                    'applied_values': proposed
                }
            )

            db.session.commit()
            return {'success': True, 'message': 'Request approved and changes applied successfully.', 'request': req.to_dict()}

        except Exception as e:
            db.session.rollback()
            AuditService.log_event(
                action="HR_CHANGE_FAILED",
                actor=reviewer,
                company_id=req.company_id,
                entity_type=req.entity_type,
                entity_id=req.entity_id,
                outcome=AuditOutcome.FAILURE.value,
                details={'error': str(e), 'approval_request_id': req.id}
            )
            return {'success': False, 'message': f'Failed to apply changes: {str(e)}', 'code': 500}

    @classmethod
    def reject_request(cls, request_id: int, reviewer, reason: str) -> dict:
        """Company Admin rejects the proposed change. Original record remains unchanged."""
        req = db.session.get(ApprovalRequest, request_id)
        if not req:
            return {'success': False, 'message': 'Approval request not found.', 'code': 404}

        if req.company_id != reviewer.primary_company_id or (
            reviewer.role not in (UserRole.COMPANY_ADMIN.value, UserRole.COMPANY_OWNER.value)
            and not reviewer.has_permission('approvals.decide')
        ):
            return {'success': False, 'message': 'Only Company Admin or Owner can reject change requests.', 'code': 403}

        if req.status != ApprovalStatus.PENDING.value:
            return {'success': False, 'message': f"Request has already been processed (Current status: {req.status}).", 'code': 400}

        now = datetime.now(timezone.utc)
        req.status = ApprovalStatus.REJECTED.value
        req.reviewer_id = reviewer.id
        req.review_notes = reason or 'Declined by Company Administrator'
        req.reviewed_at = now
        req.updated_at = now

        # If it was an employee creation, update employee status to terminated/rejected
        if req.category == ApprovalCategory.EMPLOYEE_CREATION.value and req.entity_id:
            emp = Employee.query.filter_by(id=req.entity_id, company_id=req.company_id).first()
            if emp:
                emp.employment_status = EmploymentStatus.TERMINATED.value
                emp.is_approved = False

        hist = ApprovalRequestHistory(
            approval_request_id=req.id,
            actor_id=reviewer.id,
            action="rejected",
            notes=reason or "Rejected by Company Admin"
        )
        db.session.add(hist)

        # Notify HR Manager
        notif = Notification(
            user_id=req.requester_id,
            title="Change Request Rejected",
            message=f"Your request '{req.title}' was rejected by Company Admin. Reason: {reason or 'No reason provided'}",
            type="error"
        )
        db.session.add(notif)

        AuditService.log_event(
            action="HR_CHANGE_REJECTED",
            actor=reviewer,
            company_id=req.company_id,
            entity_type=req.entity_type,
            entity_id=req.entity_id,
            outcome=AuditOutcome.SUCCESS.value,
            details={
                'approval_request_id': req.id,
                'requester_id': req.requester_id,
                'reason': reason
            }
        )

        db.session.commit()
        return {'success': True, 'message': 'Change request rejected. Original record remains unchanged.', 'request': req.to_dict()}

    @classmethod
    def request_changes(cls, request_id: int, reviewer, notes: str) -> dict:
        """Company Admin returns the request to HR Manager with notes for revision."""
        req = db.session.get(ApprovalRequest, request_id)
        if not req:
            return {'success': False, 'message': 'Approval request not found.', 'code': 404}

        if req.company_id != reviewer.primary_company_id or (
            reviewer.role not in (UserRole.COMPANY_ADMIN.value, UserRole.COMPANY_OWNER.value)
            and not reviewer.has_permission('approvals.decide')
        ):
            return {'success': False, 'message': 'Only Company Admin or Owner can request changes.', 'code': 403}

        if req.status != ApprovalStatus.PENDING.value:
            return {'success': False, 'message': f"Request has already been processed (Current status: {req.status}).", 'code': 400}

        now = datetime.now(timezone.utc)
        req.status = ApprovalStatus.CHANGES_REQUESTED.value
        req.reviewer_id = reviewer.id
        req.review_notes = notes
        req.reviewed_at = now
        req.updated_at = now

        hist = ApprovalRequestHistory(
            approval_request_id=req.id,
            actor_id=reviewer.id,
            action="returned",
            notes=notes
        )
        db.session.add(hist)

        # Notify HR Manager
        notif = Notification(
            user_id=req.requester_id,
            title="Revisions Requested: HR Change",
            message=f"Revisions requested on '{req.title}': {notes}",
            type="warning"
        )
        db.session.add(notif)

        AuditService.log_event(
            action="HR_CHANGE_RETURNED",
            actor=reviewer,
            company_id=req.company_id,
            entity_type=req.entity_type,
            entity_id=req.entity_id,
            outcome=AuditOutcome.SUCCESS.value,
            details={
                'approval_request_id': req.id,
                'requester_id': req.requester_id,
                'revision_notes': notes
            }
        )

        db.session.commit()
        return {'success': True, 'message': 'Request returned to HR Manager for adjustments.', 'request': req.to_dict()}

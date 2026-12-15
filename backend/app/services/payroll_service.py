import secrets
from datetime import datetime, timezone, date
from decimal import Decimal, ROUND_HALF_UP
from app.models.base import db
from app.models.enums import PayrollStatus, PaymentStatus, EmploymentStatus
from app.models.employee import Employee
from app.models.payroll import (
    PayrollPeriod, PayrollEntry, PayrollAdjustment, Payslip,
    PaymentStatusRecord, SalaryComponent
)
from app.services.audit_service import AuditService

def to_money(val) -> Decimal:
    if val is None:
        return Decimal('0.00')
    if isinstance(val, (int, float, str)):
        return Decimal(str(val)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    if isinstance(val, Decimal):
        return val.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    return Decimal('0.00')

class PayrollService:
    @classmethod
    def calculate_period(cls, period_id: int, user=None) -> dict:
        """
        Calculates all employee payroll entries for a specific payroll period.
        Transitions state from Draft to Calculated.
        """
        period = PayrollPeriod.query.get(period_id)
        if not period:
            return {'success': False, 'message': 'Payroll period not found.'}

        if period.status in [PayrollStatus.APPROVED.value, PayrollStatus.PROCESSED.value, PayrollStatus.FINALIZED.value]:
            return {'success': False, 'message': f'Cannot recalculate payroll in {period.status} status.'}

        company_id = period.company_id
        active_employees = Employee.query.filter_by(
            company_id=company_id,
            employment_status=EmploymentStatus.ACTIVE.value,
            is_approved=True,
            is_archived=False
        ).all()

        components = SalaryComponent.query.filter_by(company_id=company_id).all()
        allowances = [c for c in components if c.type == 'allowance']
        deductions = [c for c in components if c.type == 'deduction']

        calculated_count = 0
        total_gross = Decimal('0.00')
        total_net = Decimal('0.00')

        for emp in active_employees:
            base_pay = to_money(emp.base_salary)
            
            # Allowances calculation
            emp_allowances = Decimal('0.00')
            for a in allowances:
                if a.is_percentage:
                    emp_allowances += (base_pay * (to_money(a.percentage_value) / Decimal('100.00'))).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
                else:
                    emp_allowances += to_money(a.default_amount)

            # Deductions calculation
            emp_deductions = Decimal('0.00')
            for d in deductions:
                if d.is_percentage:
                    emp_deductions += (base_pay * (to_money(d.percentage_value) / Decimal('100.00'))).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
                else:
                    emp_deductions += to_money(d.default_amount)

            # Find or create entry
            entry = PayrollEntry.query.filter_by(
                payroll_period_id=period.id,
                employee_id=emp.id
            ).first()

            if not entry:
                entry = PayrollEntry(
                    payroll_period_id=period.id,
                    employee_id=emp.id,
                    company_id=company_id,
                    status=PayrollStatus.CALCULATED.value,
                    currency=emp.currency or 'USD'
                )
                db.session.add(entry)
                db.session.flush()

            # Existing manual adjustments
            adj_add = sum((to_money(adj.amount) for adj in entry.adjustments if adj.type == 'addition'), Decimal('0.00'))
            adj_sub = sum((to_money(adj.amount) for adj in entry.adjustments if adj.type == 'deduction'), Decimal('0.00'))

            gross = (base_pay + emp_allowances + adj_add).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
            net = (gross - (emp_deductions + adj_sub)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
            if net < Decimal('0.00'):
                net = Decimal('0.00')

            entry.base_pay = base_pay
            entry.total_allowances = emp_allowances + adj_add
            entry.total_deductions = emp_deductions + adj_sub
            entry.gross_salary = gross
            entry.net_salary = net
            entry.status = PayrollStatus.CALCULATED.value

            total_gross += gross
            total_net += net
            calculated_count += 1

        period.status = PayrollStatus.CALCULATED.value
        period.updated_at = datetime.now(timezone.utc)
        db.session.commit()

        AuditService.log_event(
            action="PAYROLL_CALCULATE",
            actor=user,
            company_id=company_id,
            entity_type="payroll_period",
            entity_id=period.id,
            details={
                'period_name': period.period_name,
                'calculated_entries': calculated_count,
                'total_gross': float(total_gross),
                'total_net': float(total_net)
            }
        )

        return {
            'success': True,
            'message': f'Payroll calculation complete for {calculated_count} employees.',
            'period': period.to_dict(),
            'calculated_entries': calculated_count,
            'total_gross': float(total_gross),
            'total_net': float(total_net)
        }

    @classmethod
    def transition_status(cls, period_id: int, target_status: str, user) -> dict:
        """
        Enforces proper lifecycle transitions:
        Draft -> Calculated -> Review -> Approved -> Finalized
        """
        period = PayrollPeriod.query.get(period_id)
        if not period:
            return {'success': False, 'message': 'Payroll period not found.'}

        allowed_transitions = {
            PayrollStatus.DRAFT.value: [PayrollStatus.CALCULATED.value, PayrollStatus.REVIEW.value, PayrollStatus.APPROVED.value],
            PayrollStatus.CALCULATED.value: [PayrollStatus.REVIEW.value, PayrollStatus.APPROVED.value, PayrollStatus.DRAFT.value],
            PayrollStatus.REVIEW.value: [PayrollStatus.APPROVED.value, PayrollStatus.CALCULATED.value],
            PayrollStatus.APPROVED.value: [PayrollStatus.PROCESSED.value, PayrollStatus.FINALIZED.value, PayrollStatus.REVIEW.value],
            PayrollStatus.PROCESSED.value: [PayrollStatus.FINALIZED.value],
            PayrollStatus.FINALIZED.value: []  # Finalized is immutable
        }

        if target_status not in allowed_transitions.get(period.status, []):
            return {
                'success': False,
                'message': f"Illegal status transition from '{period.status}' to '{target_status}'."
            }

        now = datetime.now(timezone.utc)
        period.status = target_status
        period.updated_at = now

        # Update entry statuses
        for entry in period.entries:
            entry.status = target_status

        if target_status == PayrollStatus.FINALIZED.value:
            period.finalized_at = now
            period.finalized_by_id = user.id if user else None
            # Generate payslips
            cls._generate_payslips_for_period(period)

        db.session.commit()

        AuditService.log_event(
            action=f"PAYROLL_TRANSITION_{target_status.upper()}",
            actor=user,
            company_id=period.company_id,
            entity_type="payroll_period",
            entity_id=period.id,
            details={'old_status': period.status, 'new_status': target_status}
        )

        return {
            'success': True,
            'message': f"Payroll period moved to {target_status.capitalize()}.",
            'period': period.to_dict()
        }

    @classmethod
    def _generate_payslips_for_period(cls, period: PayrollPeriod):
        """Generates formal payslips upon finalization."""
        issue_date = date.today()
        for entry in period.entries:
            if not entry.payslip:
                p_num = f"PAY-{period.id:04d}-{entry.employee_id:04d}-{secrets.token_hex(2).upper()}"
                breakdown = {
                    'base_pay': float(entry.base_pay),
                    'allowances': float(entry.total_allowances),
                    'deductions': float(entry.total_deductions),
                    'gross_salary': float(entry.gross_salary),
                    'net_salary': float(entry.net_salary),
                    'currency': entry.currency,
                    'period_start': period.start_date.isoformat(),
                    'period_end': period.end_date.isoformat()
                }
                slip = Payslip(
                    payroll_entry_id=entry.id,
                    employee_id=entry.employee_id,
                    company_id=period.company_id,
                    payslip_number=p_num,
                    issue_date=issue_date,
                    gross_amount=entry.gross_salary,
                    net_amount=entry.net_salary,
                    currency=entry.currency,
                    breakdown_json=breakdown,
                    status='issued'
                )
                db.session.add(slip)

    @classmethod
    def record_payment_status(cls, entry_id: int, status: str, method: str = "Bank Transfer",
                              reference: str = None, notes: str = None, user = None) -> dict:
        """
        Truthfully records an actual payment confirmation for a payroll entry.
        Never invents payment confirmations or transaction IDs.
        """
        entry = PayrollEntry.query.get(entry_id)
        if not entry:
            return {'success': False, 'message': 'Payroll entry not found.'}

        allowed_statuses = [s.value for s in PaymentStatus]
        if status not in allowed_statuses:
            return {'success': False, 'message': f"Invalid payment status '{status}'."}

        now = datetime.now(timezone.utc)
        record = PaymentStatusRecord(
            payroll_entry_id=entry.id,
            payment_method=method or "Bank Transfer",
            payment_status=status,
            transaction_reference=reference,
            payment_date=now if status in (PaymentStatus.PAID.value, PaymentStatus.CONFIRMED.value) else None,
            recorded_by_id=user.id if user else None,
            notes=notes,
            created_at=now
        )
        db.session.add(record)
        db.session.commit()

        AuditService.log_event(
            action=f"PAYROLL_PAYMENT_{status.upper()}",
            actor=user,
            company_id=entry.company_id,
            entity_type="payroll_entry",
            entity_id=entry.id,
            details={
                'payment_status': status,
                'payment_method': method,
                'transaction_reference': reference,
                'amount': float(entry.net_salary)
            }
        )

        return {
            'success': True,
            'message': f"Payment status updated to '{status}'.",
            'payment_record': record.to_dict()
        }

from datetime import date
from decimal import Decimal
from app.models.base import db
from app.models.enums import PayrollStatus, PaymentStatus
from app.models.employee import Employee
from app.models.payroll import PayrollPeriod, SalaryComponent, Payslip
from app.services.payroll_service import PayrollService

def test_decimal_payroll_calculation(client, company_admin):
    """Test precise decimal calculation with allowances and deductions."""
    admin_user, company = company_admin

    # Add 10% allowance and 5% deduction
    comp_allow = SalaryComponent(
        company_id=company.id,
        name="Performance Bonus",
        type="allowance",
        is_percentage=True,
        percentage_value=Decimal('10.00')
    )
    comp_ded = SalaryComponent(
        company_id=company.id,
        name="Health Insurance",
        type="deduction",
        is_percentage=False,
        default_amount=Decimal('150.00')
    )
    db.session.add_all([comp_allow, comp_ded])

    # Employee with base salary 5000.00
    emp = Employee(
        company_id=company.id,
        employee_id_number="EMP-PAY",
        first_name="Paul",
        last_name="Pay",
        email="paul@acme.com",
        joining_date=date(2023, 1, 1),
        base_salary=Decimal('5000.00')
    )
    db.session.add(emp)

    period = PayrollPeriod(
        company_id=company.id,
        period_name="November 2026",
        start_date=date(2026, 11, 1),
        end_date=date(2026, 11, 30)
    )
    db.session.add(period)
    db.session.commit()

    # Calculate
    res = PayrollService.calculate_period(period.id, user=admin_user)
    assert res['success'] is True

    entry = period.entries.first()
    assert entry.base_pay == Decimal('5000.00')
    assert entry.total_allowances == Decimal('500.00')  # 10% of 5000
    assert entry.total_deductions == Decimal('150.00')
    assert entry.gross_salary == Decimal('5500.00')     # 5000 + 500
    assert entry.net_salary == Decimal('5350.00')       # 5500 - 150

def test_payroll_lifecycle_and_finalization(client, company_admin):
    """Test Draft -> Calculated -> Review -> Approved -> Finalized and payslip generation."""
    admin_user, company = company_admin

    emp = Employee(
        company_id=company.id,
        employee_id_number="EMP-LIFECYCLE",
        first_name="Leo",
        last_name="Life",
        email="leo@acme.com",
        joining_date=date(2023, 1, 1),
        base_salary=Decimal('4000.00')
    )
    period = PayrollPeriod(
        company_id=company.id,
        period_name="Dec 2026",
        start_date=date(2026, 12, 1),
        end_date=date(2026, 12, 31)
    )
    db.session.add_all([emp, period])
    db.session.commit()

    # Calculate
    PayrollService.calculate_period(period.id, user=admin_user)
    assert period.status == PayrollStatus.CALCULATED.value

    # Review
    res_rev = PayrollService.transition_status(period.id, PayrollStatus.REVIEW.value, user=admin_user)
    assert res_rev['success'] is True

    # Approve
    res_app = PayrollService.transition_status(period.id, PayrollStatus.APPROVED.value, user=admin_user)
    assert res_app['success'] is True

    # Finalize -> triggers payslip creation
    res_fin = PayrollService.transition_status(period.id, PayrollStatus.FINALIZED.value, user=admin_user)
    assert res_fin['success'] is True

    slip = Payslip.query.filter_by(employee_id=emp.id).first()
    assert slip is not None
    assert slip.net_amount == Decimal('4000.00')

    # Cannot transition out of Finalized
    res_illegal = PayrollService.transition_status(period.id, PayrollStatus.DRAFT.value, user=admin_user)
    assert res_illegal['success'] is False

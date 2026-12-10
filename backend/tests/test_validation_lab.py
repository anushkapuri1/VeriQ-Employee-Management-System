from datetime import date
from decimal import Decimal
from app.models.base import db
from app.models.enums import DefectStatus
from app.models.employee import Employee
from app.models.department import Department
from app.models.defect import DataDefect
from app.services.validation_engine import ValidationEngine

def test_validation_engine_execution(client, company_admin):
    """Test real PostgreSQL rule execution, metrics calculation, and defect linking."""
    _, company = company_admin

    dept = Department(company_id=company.id, name="Engineering", code="ENG")
    db.session.add(dept)
    db.session.flush()

    # 1 valid employee
    emp_valid = Employee(
        company_id=company.id,
        employee_id_number="EMP-001",
        first_name="Jane",
        last_name="Doe",
        email="jane@acme.com",
        department_id=dept.id,
        joining_date=date(2023, 1, 15),
        base_salary=Decimal('7500.00')
    )
    # 1 invalid employee (bad email syntax, negative salary, missing department)
    emp_invalid = Employee(
        company_id=company.id,
        employee_id_number="EMP-002",
        first_name="Bad",
        last_name="Data",
        email="not-an-email",
        department_id=None,
        joining_date=date(2023, 1, 15),
        base_salary=Decimal('0.00')
    )
    db.session.add_all([emp_valid, emp_invalid])
    db.session.commit()

    # Run validation
    run = ValidationEngine.run_company_validation(company_id=company.id)
    assert run.status == "completed"
    assert run.total_records_evaluated == 2
    assert run.total_checks_failed > 0

    # Record validity rate: exactly 1 valid out of 2 = 50.0%
    assert float(run.record_validity_rate) == 50.0

    # Verify defect was created for bad email syntax
    defect = DataDefect.query.filter_by(
        company_id=company.id,
        entity_id=emp_invalid.id
    ).first()
    assert defect is not None
    assert defect.status == DefectStatus.OPEN.value

def test_defect_revalidation(client, company_admin):
    """Test that defect revalidation only resolves when the record is genuinely fixed."""
    _, company = company_admin

    emp = Employee(
        company_id=company.id,
        employee_id_number="EMP-FIX",
        first_name="Fix",
        last_name="Me",
        email="broken-email",
        joining_date=date(2023, 1, 15),
        base_salary=Decimal('5000.00')
    )
    db.session.add(emp)
    db.session.commit()

    # Initial validation run
    ValidationEngine.run_company_validation(company_id=company.id)

    defect = DataDefect.query.filter_by(
        company_id=company.id,
        entity_id=emp.id
    ).first()
    assert defect is not None

    # Revalidate before fixing -> should fail and remain open
    res_unfixed = ValidationEngine.revalidate_defect(defect.id)
    assert res_unfixed['resolved'] is False
    assert defect.status == DefectStatus.OPEN.value

    # Fix the email
    emp.email = "fixed@acme.com"
    db.session.commit()

    # Revalidate after fixing -> should resolve!
    res_fixed = ValidationEngine.revalidate_defect(defect.id)
    assert res_fixed['resolved'] is True
    assert defect.status == DefectStatus.RESOLVED.value

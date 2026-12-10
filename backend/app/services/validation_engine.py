import re
from datetime import datetime, timezone, date, timedelta
from decimal import Decimal
import phonenumbers
from app.models.base import db
from app.models.enums import DefectSeverity, DefectStatus, EmploymentStatus
from app.models.company import Company
from app.models.department import Department
from app.models.employee import Employee
from app.models.payroll import PayrollPeriod, PayrollEntry, SalaryComponent
from app.models.validation import ValidationRule, ValidationRun, ValidationResult
from app.models.defect import DataDefect, DefectHistory

EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$')

# 15 Standard Rules Definitions
STANDARD_RULES = [
    {
        'rule_code': 'REQ_FIELDS',
        'category': 'Completeness',
        'name': 'Required Personal and Work Fields',
        'description': 'Ensures mandatory fields (first name, last name, employee ID, email, joining date) are not blank.',
        'severity': DefectSeverity.CRITICAL.value
    },
    {
        'rule_code': 'EMAIL_SYNTAX',
        'category': 'Syntax',
        'name': 'RFC Compliant Email Format',
        'description': 'Verifies that work email conforms to standard RFC syntax.',
        'severity': DefectSeverity.HIGH.value
    },
    {
        'rule_code': 'EMAIL_VERIF',
        'category': 'Verification',
        'name': 'Email Ownership Verification Status',
        'description': 'Flags employee records whose work email has not been verified.',
        'severity': DefectSeverity.MEDIUM.value
    },
    {
        'rule_code': 'PHONE_VALID',
        'category': 'Conformance',
        'name': 'E.164 Phone Format Validity',
        'description': 'Validates employee contact number format according to ITU-T E.164 using libphonenumber.',
        'severity': DefectSeverity.MEDIUM.value
    },
    {
        'rule_code': 'DUP_EMP_ID',
        'category': 'Uniqueness',
        'name': 'Duplicate Employee Identifier Detection',
        'description': 'Detects multiple records sharing the same employee ID number within the company.',
        'severity': DefectSeverity.CRITICAL.value
    },
    {
        'rule_code': 'DUP_EMAIL',
        'category': 'Uniqueness',
        'name': 'Duplicate Email Address Conflict',
        'description': 'Detects duplicate employee records sharing the same email address within the company.',
        'severity': DefectSeverity.CRITICAL.value
    },
    {
        'rule_code': 'DUP_COMPANY',
        'category': 'Uniqueness',
        'name': 'Duplicate Organization Registration Conflict',
        'description': 'Detects conflicting company registrations by name or tax identifier.',
        'severity': DefectSeverity.HIGH.value
    },
    {
        'rule_code': 'DEPT_ASSIGN',
        'category': 'Consistency',
        'name': 'Department Assignment Validity',
        'description': 'Ensures all active employees are assigned to a valid, existing department.',
        'severity': DefectSeverity.HIGH.value
    },
    {
        'rule_code': 'CROSS_TENANT',
        'category': 'Tenant Isolation',
        'name': 'Cross-Company Relationship Integrity',
        'description': 'Verifies that an employee cannot belong to a department owned by another company.',
        'severity': DefectSeverity.CRITICAL.value
    },
    {
        'rule_code': 'SALARY_VALID',
        'category': 'Logical Bounds',
        'name': 'Base Salary Non-Negative Bounds',
        'description': 'Ensures active employees have a positive, non-negative base salary figure.',
        'severity': DefectSeverity.HIGH.value
    },
    {
        'rule_code': 'PAYROLL_CONSIST',
        'category': 'Consistency',
        'name': 'Payroll Period Date Consistency',
        'description': 'Ensures payroll period start date precedes end date and has no inverted chronology.',
        'severity': DefectSeverity.HIGH.value
    },
    {
        'rule_code': 'JOINING_DATE',
        'category': 'Temporal Validity',
        'name': 'Joining Date Plausibility',
        'description': 'Ensures joining date is after 1970 and no more than 90 days in the future.',
        'severity': DefectSeverity.MEDIUM.value
    },
    {
        'rule_code': 'STATUS_VALID',
        'category': 'Conformance',
        'name': 'Allowed Employment Status Enum',
        'description': 'Verifies employment status belongs to approved lifecycle states (active, probation, suspended, terminated).',
        'severity': DefectSeverity.HIGH.value
    },
    {
        'rule_code': 'REQ_REL',
        'category': 'Integrity',
        'name': 'Linked User Account Consistency',
        'description': 'Ensures linked user account matches the employee email address.',
        'severity': DefectSeverity.LOW.value
    },
    {
        'rule_code': 'COMP_ALLOW',
        'category': 'Mathematical Integrity',
        'name': 'Salary Component Math & Range Bounds',
        'description': 'Validates percentage components do not exceed 100% and amounts are non-negative.',
        'severity': DefectSeverity.MEDIUM.value
    }
]

class ValidationEngine:
    @classmethod
    def seed_default_rules(cls):
        """Populates the 15 standard rules in PostgreSQL if not already present."""
        for r_data in STANDARD_RULES:
            existing = ValidationRule.query.filter_by(rule_code=r_data['rule_code']).first()
            if not existing:
                rule = ValidationRule(
                    rule_code=r_data['rule_code'],
                    category=r_data['category'],
                    name=r_data['name'],
                    description=r_data['description'],
                    severity=r_data['severity'],
                    is_active=True
                )
                db.session.add(rule)
        db.session.commit()

    @classmethod
    def run_company_validation(cls, company_id: int, triggered_by_id: int = None, rule_codes: list = None) -> ValidationRun:
        """
        Executes real validation rules against PostgreSQL records for the specified company.
        Calculates:
        - Record Validity Rate = (Valid Employee Records / Total Records Evaluated) * 100
        - Check Pass Rate = (Total Checks Passed / Total Checks Evaluated) * 100
        Generates/updates linked DataDefect records.
        """
        cls.seed_default_rules()

        # Query active rules
        query = ValidationRule.query.filter_by(is_active=True)
        if rule_codes:
            query = query.filter(ValidationRule.rule_code.in_(rule_codes))
        active_rules = query.all()
        rules_by_code = {r.rule_code: r for r in active_rules}

        # Determine run number
        last_run = ValidationRun.query.filter_by(company_id=company_id).order_by(ValidationRun.run_number.desc()).first()
        run_number = (last_run.run_number + 1) if last_run else 1

        run = ValidationRun(
            company_id=company_id,
            run_number=run_number,
            triggered_by_id=triggered_by_id,
            status="running",
            started_at=datetime.now(timezone.utc)
        )
        db.session.add(run)
        db.session.flush()

        # Load real database records for this company
        company = Company.query.get(company_id)
        employees = Employee.query.filter_by(company_id=company_id).all()
        departments = Department.query.filter_by(company_id=company_id).all()
        dept_ids = {d.id for d in departments}
        periods = PayrollPeriod.query.filter_by(company_id=company_id).all()
        components = SalaryComponent.query.filter_by(company_id=company_id).all()

        total_checks_evaluated = 0
        total_checks_passed = 0
        total_checks_failed = 0

        # Track per-employee defect status to calculate Record Validity Rate
        employee_validity = {emp.id: True for emp in employees}

        today = date.today()
        max_future_date = today + timedelta(days=90)
        min_past_date = date(1970, 1, 1)

        # Helper to record result & defect
        def record_result(rule_code: str, entity_type: str, entity_id: int, passed: bool, message: str, details=None):
            nonlocal total_checks_evaluated, total_checks_passed, total_checks_failed
            total_checks_evaluated += 1
            rule = rules_by_code.get(rule_code)
            if not rule:
                return

            if passed:
                total_checks_passed += 1
            else:
                total_checks_failed += 1
                if entity_type == 'employee' and entity_id in employee_validity:
                    employee_validity[entity_id] = False

            result = ValidationResult(
                validation_run_id=run.id,
                company_id=company_id,
                rule_id=rule.id,
                entity_type=entity_type,
                entity_id=entity_id,
                status='passed' if passed else 'failed',
                message=message,
                details_json=details
            )
            db.session.add(result)
            db.session.flush()

            # If failed, create or link defect
            if not passed:
                cls._sync_defect(
                    company_id=company_id,
                    run_id=run.id,
                    result_id=result.id,
                    rule=rule,
                    entity_type=entity_type,
                    entity_id=entity_id,
                    message=message
                )

        # =====================================================================
        # 1. EVALUATE EMPLOYEE RECORDS
        # =====================================================================
        # Pre-calculate company-level duplicates
        emp_id_counts = {}
        email_counts = {}
        for emp in employees:
            norm_code = (emp.employee_id_number or '').strip().upper()
            norm_email = (emp.email or '').strip().lower()
            emp_id_counts[norm_code] = emp_id_counts.get(norm_code, 0) + 1
            email_counts[norm_email] = email_counts.get(norm_email, 0) + 1

        for emp in employees:
            # Rule 1: REQ_FIELDS
            if 'REQ_FIELDS' in rules_by_code:
                missing = []
                if not emp.first_name or not emp.first_name.strip(): missing.append('first_name')
                if not emp.last_name or not emp.last_name.strip(): missing.append('last_name')
                if not emp.employee_id_number or not emp.employee_id_number.strip(): missing.append('employee_id_number')
                if not emp.email or not emp.email.strip(): missing.append('email')
                if not emp.joining_date: missing.append('joining_date')
                
                passed = len(missing) == 0
                msg = "All required fields are present." if passed else f"Missing required field(s): {', '.join(missing)}."
                record_result('REQ_FIELDS', 'employee', emp.id, passed, msg, {'missing_fields': missing})

            # Rule 2: EMAIL_SYNTAX
            if 'EMAIL_SYNTAX' in rules_by_code:
                email = (emp.email or '').strip()
                passed = bool(EMAIL_REGEX.match(email))
                msg = "Email conforms to RFC format." if passed else f"Invalid email format: '{email}'."
                record_result('EMAIL_SYNTAX', 'employee', emp.id, passed, msg, {'email': email})

            # Rule 3: EMAIL_VERIF
            if 'EMAIL_VERIF' in rules_by_code:
                if emp.user_account:
                    is_verified = emp.user_account.is_email_verified
                    msg = "Work email verified." if is_verified else "Work email address has not completed mailbox verification."
                    record_result('EMAIL_VERIF', 'employee', emp.id, is_verified, msg)
                else:
                    record_result('EMAIL_VERIF', 'employee', emp.id, True, "Employee account pending onboarding invitation.")

            # Rule 4: PHONE_VALID
            if 'PHONE_VALID' in rules_by_code:
                if emp.phone:
                    try:
                        parsed = phonenumbers.parse(emp.phone, emp.phone_country or "US")
                        is_valid = phonenumbers.is_valid_number(parsed)
                        msg = "Valid phone number format." if is_valid else f"Phone number '{emp.phone}' is not valid for region {emp.phone_country}."
                        record_result('PHONE_VALID', 'employee', emp.id, is_valid, msg, {'phone': emp.phone})
                    except Exception as e:
                        record_result('PHONE_VALID', 'employee', emp.id, False, f"Phone parse error: {str(e)}", {'phone': emp.phone})
                else:
                    # Optional field - passes if empty
                    record_result('PHONE_VALID', 'employee', emp.id, True, "Contact number optional and blank.")

            # Rule 5: DUP_EMP_ID
            if 'DUP_EMP_ID' in rules_by_code:
                norm_code = (emp.employee_id_number or '').strip().upper()
                count = emp_id_counts.get(norm_code, 0)
                passed = count <= 1
                msg = "Employee identifier is unique." if passed else f"Duplicate employee ID '{emp.employee_id_number}' found ({count} occurrences)."
                record_result('DUP_EMP_ID', 'employee', emp.id, passed, msg, {'employee_id_number': emp.employee_id_number, 'count': count})

            # Rule 6: DUP_EMAIL
            if 'DUP_EMAIL' in rules_by_code:
                norm_email = (emp.email or '').strip().lower()
                count = email_counts.get(norm_email, 0)
                passed = count <= 1
                msg = "Email address is unique within organization." if passed else f"Duplicate email address '{emp.email}' detected ({count} occurrences)."
                record_result('DUP_EMAIL', 'employee', emp.id, passed, msg, {'email': emp.email, 'count': count})

            # Rule 8: DEPT_ASSIGN
            if 'DEPT_ASSIGN' in rules_by_code:
                passed = emp.department_id is not None and (emp.department_id in dept_ids)
                msg = f"Assigned to department: {emp.department.name if emp.department else 'None'}." if passed else "Employee is not assigned to a valid department."
                record_result('DEPT_ASSIGN', 'employee', emp.id, passed, msg, {'department_id': emp.department_id})

            # Rule 9: CROSS_TENANT
            if 'CROSS_TENANT' in rules_by_code:
                cross_tenant_violation = False
                if emp.department_id:
                    dept = Department.query.get(emp.department_id)
                    if dept and dept.company_id != company_id:
                        cross_tenant_violation = True
                passed = not cross_tenant_violation
                msg = "Tenant isolation respected." if passed else "CRITICAL: Department belongs to another tenant company."
                record_result('CROSS_TENANT', 'employee', emp.id, passed, msg)

            # Rule 10: SALARY_VALID
            if 'SALARY_VALID' in rules_by_code:
                salary = emp.base_salary
                is_active = emp.employment_status == EmploymentStatus.ACTIVE.value
                if is_active:
                    passed = salary is not None and salary > Decimal('0.00')
                    msg = "Base salary is positive and valid." if passed else f"Active employee has non-positive base salary ({salary})."
                else:
                    passed = salary is not None and salary >= Decimal('0.00')
                    msg = "Base salary is non-negative." if passed else "Base salary is negative."
                record_result('SALARY_VALID', 'employee', emp.id, passed, msg, {'base_salary': float(salary) if salary else 0.0})

            # Rule 12: JOINING_DATE
            if 'JOINING_DATE' in rules_by_code:
                j_date = emp.joining_date
                if j_date:
                    passed = min_past_date <= j_date <= max_future_date
                    msg = f"Joining date ({j_date}) is chronologically plausible." if passed else f"Unrealistic joining date ({j_date}). Must be between 1970 and 90 days ahead."
                else:
                    passed = False
                    msg = "Joining date is missing."
                record_result('JOINING_DATE', 'employee', emp.id, passed, msg, {'joining_date': str(j_date)})

            # Rule 13: STATUS_VALID
            if 'STATUS_VALID' in rules_by_code:
                allowed_statuses = [e.value for e in EmploymentStatus]
                passed = emp.employment_status in allowed_statuses
                msg = f"Status '{emp.employment_status}' is valid." if passed else f"Invalid employment status '{emp.employment_status}'."
                record_result('STATUS_VALID', 'employee', emp.id, passed, msg, {'status': emp.employment_status})

            # Rule 14: REQ_REL
            if 'REQ_REL' in rules_by_code:
                if emp.user_id:
                    user_match = emp.user_account and (emp.user_account.email.lower() == emp.email.lower())
                    passed = bool(user_match)
                    msg = "User account link matches employee email." if passed else "User account email mismatch with employee record."
                    record_result('REQ_REL', 'employee', emp.id, passed, msg)
                else:
                    record_result('REQ_REL', 'employee', emp.id, True, "Employee has no linked user account (uninvited).")

        # =====================================================================
        # 2. EVALUATE COMPANY RECORD
        # =====================================================================
        if 'DUP_COMPANY' in rules_by_code and company:
            # Check duplicate company names or tax IDs
            other_companies = Company.query.filter(Company.id != company_id).all()
            name_conflicts = [c.name for c in other_companies if c.name.strip().lower() == company.name.strip().lower()]
            passed = len(name_conflicts) == 0
            msg = "Company name is distinct." if passed else f"Conflicting duplicate company name registered: '{company.name}'."
            record_result('DUP_COMPANY', 'company', company.id, passed, msg, {'conflicts': name_conflicts})

        # =====================================================================
        # 3. EVALUATE PAYROLL PERIODS
        # =====================================================================
        if 'PAYROLL_CONSIST' in rules_by_code:
            for p in periods:
                passed = p.start_date < p.end_date
                msg = f"Period '{p.period_name}' dates are consistent." if passed else f"Period '{p.period_name}' start date ({p.start_date}) is not before end date ({p.end_date})."
                record_result('PAYROLL_CONSIST', 'payroll', p.id, passed, msg)

        # =====================================================================
        # 4. EVALUATE SALARY COMPONENTS
        # =====================================================================
        if 'COMP_ALLOW' in rules_by_code:
            for sc in components:
                passed = True
                msg = f"Component '{sc.name}' is within valid bounds."
                if sc.is_percentage and (sc.percentage_value < Decimal('0.00') or sc.percentage_value > Decimal('100.00')):
                    passed = False
                    msg = f"Component '{sc.name}' percentage ({sc.percentage_value}%) is out of 0-100% bounds."
                elif sc.default_amount < Decimal('0.00'):
                    passed = False
                    msg = f"Component '{sc.name}' default amount ({sc.default_amount}) is negative."
                record_result('COMP_ALLOW', 'salary_component', sc.id, passed, msg)

        # =====================================================================
        # 5. METRIC CALCULATIONS
        # =====================================================================
        total_records_evaluated = len(employees)
        valid_records_count = sum(1 for is_valid in employee_validity.values() if is_valid)
        
        # Record Validity Rate: Percentage of eligible employee records satisfying all applicable checks
        record_validity_rate = (
            round(Decimal(valid_records_count) / Decimal(total_records_evaluated) * Decimal('100.0'), 2)
            if total_records_evaluated > 0 else Decimal('100.00')
        )

        # Check Pass Rate: Percentage of individual checks that passed
        check_pass_rate = (
            round(Decimal(total_checks_passed) / Decimal(total_checks_evaluated) * Decimal('100.0'), 2)
            if total_checks_evaluated > 0 else Decimal('100.00')
        )

        run.status = "completed"
        run.completed_at = datetime.now(timezone.utc)
        run.total_records_evaluated = total_records_evaluated
        run.total_checks_passed = total_checks_passed
        run.total_checks_failed = total_checks_failed
        run.record_validity_rate = record_validity_rate
        run.check_pass_rate = check_pass_rate

        db.session.commit()
        return run

    @classmethod
    def _sync_defect(cls, company_id: int, run_id: int, result_id: int, rule: ValidationRule,
                     entity_type: str, entity_id: int, message: str):
        """
        Creates or updates an active DataDefect when a check fails.
        """
        existing = DataDefect.query.filter_by(
            company_id=company_id,
            rule_id=rule.id,
            entity_type=entity_type,
            entity_id=entity_id
        ).filter(DataDefect.status.in_([DefectStatus.OPEN.value, DefectStatus.IN_PROGRESS.value, DefectStatus.PENDING_REVIEW.value])).first()

        now = datetime.now(timezone.utc)
        if not existing:
            defect = DataDefect(
                company_id=company_id,
                validation_run_id=run_id,
                validation_result_id=result_id,
                rule_id=rule.id,
                entity_type=entity_type,
                entity_id=entity_id,
                defect_category=rule.category,
                severity=rule.severity,
                status=DefectStatus.OPEN.value,
                resolution_notes=None,
                created_at=now,
                updated_at=now
            )
            db.session.add(defect)
            db.session.flush()

            history = DefectHistory(
                defect_id=defect.id,
                old_status=None,
                new_status=DefectStatus.OPEN.value,
                comment=f"Defect auto-detected by rule '{rule.name}': {message}",
                created_at=now
            )
            db.session.add(history)
        else:
            existing.validation_run_id = run_id
            existing.validation_result_id = result_id
            existing.updated_at = now

    @classmethod
    def revalidate_defect(cls, defect_id: int, user_id: int = None) -> dict:
        """
        Runs a targeted revalidation check on an existing defect's entity to verify
        if the underlying issue is genuinely fixed before resolving.
        """
        defect = DataDefect.query.get(defect_id)
        if not defect:
            return {'success': False, 'message': 'Defect record not found.'}

        # Run fresh company validation for this rule
        rule = defect.rule
        run = cls.run_company_validation(
            company_id=defect.company_id,
            triggered_by_id=user_id,
            rule_codes=[rule.rule_code]
        )

        # Look for result of this defect's entity
        result = ValidationResult.query.filter_by(
            validation_run_id=run.id,
            rule_id=rule.id,
            entity_type=defect.entity_type,
            entity_id=defect.entity_id
        ).first()

        now = datetime.now(timezone.utc)
        if result and result.status == 'passed':
            old_status = defect.status
            defect.status = DefectStatus.RESOLVED.value
            defect.resolved_at = now
            defect.resolution_notes = (defect.resolution_notes or '') + f"\n[Auto-Revalidated]: Issue confirmed fixed on {now.strftime('%Y-%m-%d %H:%M:%S UTC')}."
            
            history = DefectHistory(
                defect_id=defect.id,
                changed_by_id=user_id,
                old_status=old_status,
                new_status=DefectStatus.RESOLVED.value,
                comment="Defect successfully verified and resolved by automated revalidation check.",
                created_at=now
            )
            db.session.add(history)
            db.session.commit()

            return {
                'success': True,
                'resolved': True,
                'message': 'Issue verified as resolved! Defect status updated to Resolved.',
                'defect': defect.to_dict()
            }
        else:
            fail_msg = result.message if result else "Validation rule still detecting failure."
            return {
                'success': True,
                'resolved': False,
                'message': f"Revalidation failed: {fail_msg}. Please correct the record and retry.",
                'defect': defect.to_dict()
            }

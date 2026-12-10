import re
from collections import defaultdict
from datetime import date, datetime, timezone
from app import db
from app.models.employee import Employee
from app.models.data_quality import DataQualityIssue
from app.services.validation import validate_phone
from flask_login import current_user

EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$')
REQUIRED_FIELDS = ['full_name', 'email', 'phone', 'department_id', 'designation',
                   'joining_date', 'salary', 'status']

def _is_employee_valid(emp: Employee) -> bool:
    """Check if all fields in an employee record adhere to validity formats and constraints."""
    if not emp.full_name or len(emp.full_name.strip()) < 2:
        return False
    if not EMAIL_REGEX.match(emp.email or ''):
        return False
    ok_phone, _ = validate_phone(emp.phone or '', emp.country or 'India')
    if not ok_phone:
        return False
    if emp.salary is None or float(emp.salary) <= 0 or float(emp.salary) > 100000000:
        return False
    if emp.joining_date and emp.joining_date > date.today():
        return False
    if emp.status not in ['Active', 'Inactive', 'On Leave', 'Terminated']:
        return False
    return True

def calculate_quality_scores(company_id=None):
    """Transparently calculate completeness, validity, uniqueness, and consistency scores scoped to company."""
    if company_id is None and current_user and getattr(current_user, 'is_authenticated', False):
        company_id = getattr(current_user, 'company_id', None)

    query = Employee.query
    if company_id is not None:
        query = query.filter(Employee.company_id == company_id)
    employees = query.all()

    total = len(employees)
    if total == 0:
        return {
            'overall': 0.0,
            'completeness': 0.0,
            'validity': 0.0,
            'uniqueness': 0.0,
            'consistency': 0.0,
            'total_records': 0,
            'records_with_issues': 0,
            'complete_records': 0,
            'incomplete_records': 0
        }

    # 1. Completeness = (Populated required fields / Total required fields examined) * 100
    total_populated = 0
    total_required = total * len(REQUIRED_FIELDS)
    complete_records_count = 0

    for emp in employees:
        emp_pop = 0
        for field in REQUIRED_FIELDS:
            val = getattr(emp, field, None)
            if val is not None and str(val).strip() != '':
                emp_pop += 1
        total_populated += emp_pop
        if emp_pop == len(REQUIRED_FIELDS):
            complete_records_count += 1

    completeness = round((total_populated / total_required) * 100, 2)
    incomplete_records_count = total - complete_records_count

    # 2. Validity = (Records passing all format/range constraints / Total records) * 100
    valid_count = sum(1 for e in employees if _is_employee_valid(e))
    validity = round((valid_count / total) * 100, 2)

    # 3. Uniqueness = (Unique email and employee_id occurrences / Total records) * 100
    emails = [e.email.lower() for e in employees if e.email]
    unique_emails = len(set(emails))
    uniqueness = round((unique_emails / total) * 100, 2)

    # 4. Consistency = (Records with valid, active department association / Total records) * 100
    consistent = sum(1 for e in employees if e.department_id is not None and e.department is not None and e.department.is_active)
    consistency = round((consistent / total) * 100, 2)

    # Overall Quality Score = Completeness * 0.35 + Validity * 0.30 + Uniqueness * 0.20 + Consistency * 0.15
    overall = round(
        (completeness * 0.35) + (validity * 0.30) + (uniqueness * 0.20) + (consistency * 0.15),
        2
    )

    issue_query = db.session.query(DataQualityIssue.employee_id).filter(
        DataQualityIssue.status.in_(['Open', 'Pending Review'])
    )
    if company_id is not None:
        issue_query = issue_query.filter(DataQualityIssue.company_id == company_id)
    open_issues_count = issue_query.distinct().count()

    return {
        'overall': overall,
        'completeness': completeness,
        'validity': validity,
        'uniqueness': uniqueness,
        'consistency': consistency,
        'total_records': total,
        'records_with_issues': open_issues_count,
        'complete_records': complete_records_count,
        'incomplete_records': incomplete_records_count
    }

def run_quality_scan(company_id=None):
    """
    Examine employee records in SQLite and detect actual data quality defects across 6 TQM rules,
    strictly scoped to the specified or current authenticated company workspace.
    """
    if company_id is None and current_user and getattr(current_user, 'is_authenticated', False):
        company_id = getattr(current_user, 'company_id', None)

    emp_query = Employee.query
    if company_id is not None:
        emp_query = emp_query.filter(Employee.company_id == company_id)
    employees = emp_query.all()
    detected_defects = []  # list of tuples: (emp_id, category, description, severity, suggested_correction)

    # Duplicate tracking maps
    emp_ids_map = defaultdict(list)
    emails_map = defaultdict(list)

    for emp in employees:
        raw_emp_id = (emp.employee_id or '').strip().upper()
        if raw_emp_id:
            emp_ids_map[raw_emp_id].append(emp)

        raw_email = (emp.email or '').strip().lower()
        if raw_email:
            emails_map[raw_email].append(emp)

    # 1. Detect duplicates across entire database
    for raw_emp_id, id_group in emp_ids_map.items():
        if len(id_group) > 1:
            for emp in id_group:
                other_ids = [e.id for e in id_group if e.id != emp.id]
                detected_defects.append((
                    emp.id,
                    'Duplicate Identifier',
                    f"Employee ID '{emp.employee_id}' is shared with record(s) {other_ids}.",
                    'Critical',
                    "Assign a distinct, unique employee identifier (e.g., VRQ-XXXXX).",
                    "Primary Key Uniqueness Constraint"
                ))

    for raw_email, email_group in emails_map.items():
        if len(email_group) > 1:
            for emp in email_group:
                other_names = [f"{e.full_name} ({e.employee_id})" for e in email_group if e.id != emp.id]
                detected_defects.append((
                    emp.id,
                    'Duplicate Email',
                    f"Email address '{emp.email}' is already registered to {', '.join(other_names)}.",
                    'Critical',
                    "Assign a unique corporate or personal email address.",
                    "Corporate Email Uniqueness"
                ))

    # 2. Per-record field evaluations
    for emp in employees:
        # A. Missing required fields
        for field in REQUIRED_FIELDS:
            val = getattr(emp, field, None)
            if val is None or str(val).strip() == '':
                field_label = field.replace('_', ' ').capitalize()
                detected_defects.append((
                    emp.id,
                    'Missing Field',
                    f"Mandatory attribute '{field_label}' is missing or empty.",
                    'Critical' if field in ['full_name', 'email', 'department_id', 'designation'] else 'High',
                    f"Provide a complete, valid value for {field_label}.",
                    f"Mandatory Attribute Completeness ({field_label})"
                ))

        # B. Invalid email format
        if emp.email and not EMAIL_REGEX.match(emp.email):
            detected_defects.append((
                emp.id,
                'Invalid Email',
                f"Email address '{emp.email}' does not adhere to standard email syntax (RFC-5322).",
                'High',
                "Update to a valid standard email format (user@domain.com).",
                "RFC-5322 Email Syntax Standard"
            ))

        # C. Invalid phone number format
        if emp.phone:
            ok_phone, phone_msg = validate_phone(emp.phone, emp.country or 'India')
            if not ok_phone:
                detected_defects.append((
                    emp.id,
                    'Invalid Phone',
                    f"Phone '{emp.phone}' ({emp.country or 'India'}): {phone_msg or 'Format invalid'}",
                    'Medium',
                    f"Enter a valid recognized phone number for {emp.country or 'India'}.",
                    f"E.164 ITU Telecommunication Standard ({emp.country or 'India'})"
                ))

        # D. Inconsistent or invalid salary
        if emp.salary is not None:
            curr_sym = '₹' if (getattr(emp, 'salary_currency', 'INR') or 'INR').upper() == 'INR' else '$'
            try:
                sal_num = float(emp.salary)
                if sal_num <= 0:
                    detected_defects.append((
                        emp.id,
                        'Invalid Salary',
                        f"Salary amount ({curr_sym}{sal_num:,.2f}) is non-positive or zero.",
                        'High',
                        "Provide a valid positive compensation figure.",
                        "Non-Negative Compensation Benchmark"
                    ))
                elif sal_num > 100000000:
                    detected_defects.append((
                        emp.id,
                        'Invalid Salary',
                        f"Salary amount ({curr_sym}{sal_num:,.2f}) exceeds organizational benchmark limit.",
                        'Medium',
                        "Verify whether remuneration was recorded with incorrect scaling or extra zeroes.",
                        "Executive Remuneration Outlier Cap"
                    ))
            except (ValueError, TypeError):
                detected_defects.append((
                    emp.id,
                    'Invalid Salary',
                    f"Salary value '{emp.salary}' is not a valid numeric currency amount.",
                    'High',
                    "Enter a valid decimal or integer amount.",
                    "Numeric Currency Amount Constraint"
                ))

        # E. Future or historical date anomaly
        if emp.joining_date:
            if emp.joining_date > date.today():
                detected_defects.append((
                    emp.id,
                    'Future Joining Date',
                    f"Joining date '{emp.joining_date.isoformat()}' is set in the future.",
                    'Medium',
                    "Verify and set joining date to today or a historical appointment date.",
                    "Chronological Temporal Constraint"
                ))
            elif emp.joining_date < date(1970, 1, 1):
                detected_defects.append((
                    emp.id,
                    'Historical Date Anomaly',
                    f"Joining date '{emp.joining_date.isoformat()}' precedes organizational baseline year (1970).",
                    'Low',
                    "Confirm appointment record against archive documents.",
                    "Baseline Epoch Range Constraint"
                ))

        # F. Department consistency
        if emp.department_id is not None:
            if not emp.department:
                detected_defects.append((
                    emp.id,
                    'Inconsistent Department',
                    f"Referenced Department ID {emp.department_id} does not exist in the department registry.",
                    'Critical',
                    "Reassign employee to an active department.",
                    "Active Department Referential Integrity"
                ))
            elif not emp.department.is_active:
                detected_defects.append((
                    emp.id,
                    'Inconsistent Department',
                    f"Assigned department '{emp.department.name}' is currently inactive or decommissioned.",
                    'High',
                    "Reassign employee to an active operational department.",
                    "Decommissioned Department Assignment"
                ))

        # G. Invalid employment status
        valid_statuses = ['Active', 'Inactive', 'On Leave', 'Terminated']
        if emp.status and emp.status not in valid_statuses:
            detected_defects.append((
                emp.id,
                'Invalid Status',
                f"Status '{emp.status}' is not recognized (valid options: {', '.join(valid_statuses)}).",
                'Medium',
                "Update employee status to an approved operational state.",
                "Operational Status Enumeration"
            ))

        # H. Suspicious / invalid name
        if emp.full_name and len(emp.full_name.strip()) < 2:
            detected_defects.append((
                emp.id,
                'Invalid Name',
                f"Employee name '{emp.full_name}' is too short (minimum 2 characters required).",
                'High',
                "Enter the employee's verified full name.",
                "Verified Identity Name Length"
            ))

    # 3. Synchronize with DataQualityIssue table
    existing_query = DataQualityIssue.query
    if company_id is not None:
        existing_query = existing_query.filter(DataQualityIssue.company_id == company_id)
    existing_issues = existing_query.all()

    # Map by (employee_id, category)
    existing_map = {(issue.employee_id, issue.category): issue for issue in existing_issues}
    active_keys = set()

    for emp_id, category, description, severity, suggested_correction, rule_name in detected_defects:
        key = (emp_id, category)
        active_keys.add(key)
        now_ts = datetime.now(timezone.utc)
        if key in existing_map:
            issue = existing_map[key]
            # Update description, severity, correction, rule_name if needed
            issue.description = description
            issue.severity = severity
            issue.suggested_correction = suggested_correction
            issue.rule_name = rule_name
            issue.updated_at = now_ts
            # If it was previously marked Resolved, but data is still broken, reopen as Pending Review
            # Keep Reviewed intact so admin's triage isn't lost
            if issue.status == 'Resolved':
                issue.status = 'Pending Review'
                issue.resolved_at = None
        else:
            # Create new issue with default 'Pending Review'
            emp_obj = next((e for e in employees if e.id == emp_id), None)
            c_id = company_id or (emp_obj.company_id if emp_obj else None) or 1
            new_issue = DataQualityIssue(
                company_id=c_id,
                employee_id=emp_id,
                category=category,
                rule_name=rule_name,
                description=description,
                severity=severity,
                suggested_correction=suggested_correction,
                status='Pending Review',
                created_at=now_ts,
                updated_at=now_ts
            )
            db.session.add(new_issue)

    # 4. Resolve or clean up issues that are no longer detected
    for key, issue in existing_map.items():
        if key not in active_keys:
            # Issue has been corrected in employee records!
            if issue.status in ['Pending Review', 'Open', 'Reviewed']:
                issue.status = 'Resolved'
                issue.resolved_at = datetime.now(timezone.utc)
                issue.description = f"{issue.description} [Remediated: Constraint satisfied]"

    db.session.commit()

def verify_defect_is_resolved(issue: DataQualityIssue) -> tuple:
    """
    Checks whether the underlying employee data has actually been corrected
    for the specific defect category.
    Returns (True, '') if fixed, or (False, reason) if still violating rules.
    """
    emp = issue.employee
    if not emp:
        return True, "Employee record was removed"

    cat = issue.category

    if cat == 'Invalid Email':
        if not emp.email or not EMAIL_REGEX.match(emp.email):
            return False, f"Email '{emp.email or 'BLANK'}' is still not valid RFC-5322 syntax"

    elif cat == 'Duplicate Email':
        q = Employee.query.filter_by(email=emp.email)
        if issue.company_id is not None:
            q = q.filter_by(company_id=issue.company_id)
        if q.count() > 1:
            return False, f"Email '{emp.email}' is still duplicated across multiple employee records"

    elif cat == 'Invalid Phone':
        ok_phone, phone_msg = validate_phone(emp.phone or '', emp.country or 'India')
        if not ok_phone:
            return False, f"Phone '{emp.phone}' ({emp.country}): {phone_msg or 'Format invalid'}"

    elif cat == 'Duplicate Identifier':
        q = Employee.query.filter_by(employee_id=emp.employee_id)
        if issue.company_id is not None:
            q = q.filter_by(company_id=issue.company_id)
        if q.count() > 1:
            return False, f"Employee ID '{emp.employee_id}' is still shared with another employee"

    elif cat == 'Invalid Salary':
        if emp.salary is None:
            return False, "Salary is still missing"
        try:
            sal = float(emp.salary)
            if sal <= 0:
                return False, f"Salary ({sal}) is still zero or negative"
            if sal > 100000000:
                return False, f"Salary ({sal}) still exceeds organizational benchmark"
        except (ValueError, TypeError):
            return False, "Salary value is not a valid number"

    elif cat == 'Future Joining Date':
        if emp.joining_date and emp.joining_date > date.today():
            return False, f"Joining date ({emp.joining_date}) is still set in the future"

    elif cat == 'Historical Date Anomaly':
        if emp.joining_date and emp.joining_date < date(1970, 1, 1):
            return False, f"Joining date ({emp.joining_date}) is still before 1970"

    elif cat == 'Missing Field':
        for field in REQUIRED_FIELDS:
            val = getattr(emp, field, None)
            if val is None or str(val).strip() == '':
                return False, f"Required field '{field.replace('_', ' ').capitalize()}' is still empty"

    elif cat == 'Inconsistent Department':
        if not emp.department:
            return False, f"Department ID {emp.department_id} still does not exist"
        if not emp.department.is_active:
            return False, f"Department '{emp.department.name}' is still decommissioned or inactive"

    elif cat == 'Invalid Status':
        valid_statuses = ['Active', 'Inactive', 'On Leave', 'Terminated']
        if emp.status not in valid_statuses:
            return False, f"Status '{emp.status}' is still not an approved operational status"

    elif cat == 'Invalid Name':
        if not emp.full_name or len(emp.full_name.strip()) < 2:
            return False, f"Full name '{emp.full_name}' is still shorter than 2 characters"

    return True, ''


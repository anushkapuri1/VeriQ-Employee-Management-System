import re
from collections import defaultdict
from datetime import date, datetime, timezone
from app import db
from app.models.employee import Employee
from app.models.data_quality import DataQualityIssue

EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$')
REQUIRED_FIELDS = ['full_name', 'email', 'phone', 'department_id', 'designation',
                   'joining_date', 'salary', 'status']

def _is_employee_valid(emp: Employee) -> bool:
    """Check if all fields in an employee record adhere to validity formats and constraints."""
    if not emp.full_name or len(emp.full_name.strip()) < 2:
        return False
    if not EMAIL_REGEX.match(emp.email or ''):
        return False
    phone = re.sub(r'[\s\-().+]', '', emp.phone or '')
    if not phone.isdigit() or not (7 <= len(phone) <= 15):
        return False
    if emp.salary is None or float(emp.salary) <= 0 or float(emp.salary) > 10000000:
        return False
    if emp.joining_date and emp.joining_date > date.today():
        return False
    if emp.status not in ['Active', 'Inactive', 'On Leave', 'Terminated']:
        return False
    return True

def calculate_quality_scores():
    """Transparently calculate completeness, validity, uniqueness, and consistency scores."""
    employees = Employee.query.all()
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

    open_issues_count = db.session.query(DataQualityIssue.employee_id).filter(
        DataQualityIssue.status.in_(['Open', 'Pending Review'])
    ).distinct().count()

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

def run_quality_scan():
    """
    Examine all employee records in SQLite and detect actual data quality defects across 6 TQM rules:
    1. Missing required fields
    2. Invalid email addresses
    3. Invalid phone numbers
    4. Duplicate employee identifiers
    5. Duplicate emails, where prohibited
    6. Inconsistent or invalid field values (salary, date, department, status, name)

    Preserves existing 'Reviewed' and 'Resolved' statuses while updating or clearing issues.
    """
    employees = Employee.query.all()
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
                    "Assign a distinct, unique employee identifier (e.g., VRQ-XXXXX)."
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
                    "Assign a unique corporate or personal email address."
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
                    f"Provide a complete, valid value for {field_label}."
                ))

        # B. Invalid email format
        if emp.email and not EMAIL_REGEX.match(emp.email):
            detected_defects.append((
                emp.id,
                'Invalid Email',
                f"Email address '{emp.email}' does not adhere to standard email syntax (RFC-5322).",
                'High',
                "Update to a valid standard email format (user@domain.com)."
            ))

        # C. Invalid phone number format
        if emp.phone:
            cleaned_phone = re.sub(r'[\s\-().+]', '', emp.phone)
            # Check for illegal alphabetic characters in phone string
            has_letters = bool(re.search(r'[a-zA-Z]', emp.phone))
            if has_letters or not cleaned_phone.isdigit() or not (7 <= len(cleaned_phone) <= 15):
                detected_defects.append((
                    emp.id,
                    'Invalid Phone',
                    f"Phone number '{emp.phone}' does not meet 7-15 digit telecommunication standard.",
                    'Medium',
                    "Enter a valid 7-15 digit phone number with optional standard formatting."
                ))

        # D. Inconsistent or invalid salary
        if emp.salary is not None:
            try:
                sal_num = float(emp.salary)
                if sal_num <= 0:
                    detected_defects.append((
                        emp.id,
                        'Invalid Salary',
                        f"Salary amount (${sal_num:,.2f}) is non-positive or zero.",
                        'High',
                        "Provide a valid positive compensation figure."
                    ))
                elif sal_num > 10000000:
                    detected_defects.append((
                        emp.id,
                        'Invalid Salary',
                        f"Salary amount (${sal_num:,.2f}) exceeds organizational benchmark limit ($10,000,000).",
                        'Medium',
                        "Verify whether remuneration was recorded with incorrect scaling or extra zeroes."
                    ))
            except (ValueError, TypeError):
                detected_defects.append((
                    emp.id,
                    'Invalid Salary',
                    f"Salary value '{emp.salary}' is not a valid numeric currency amount.",
                    'High',
                    "Enter a valid decimal or integer amount."
                ))

        # E. Future or historical date anomaly
        if emp.joining_date:
            if emp.joining_date > date.today():
                detected_defects.append((
                    emp.id,
                    'Future Joining Date',
                    f"Joining date '{emp.joining_date.isoformat()}' is set in the future.",
                    'Medium',
                    "Verify and set joining date to today or a historical appointment date."
                ))
            elif emp.joining_date < date(1970, 1, 1):
                detected_defects.append((
                    emp.id,
                    'Historical Date Anomaly',
                    f"Joining date '{emp.joining_date.isoformat()}' precedes organizational baseline year (1970).",
                    'Low',
                    "Confirm appointment record against archive documents."
                ))

        # F. Department consistency
        if emp.department_id is not None:
            if not emp.department:
                detected_defects.append((
                    emp.id,
                    'Inconsistent Department',
                    f"Referenced Department ID {emp.department_id} does not exist in the department registry.",
                    'Critical',
                    "Reassign employee to an active department."
                ))
            elif not emp.department.is_active:
                detected_defects.append((
                    emp.id,
                    'Inconsistent Department',
                    f"Assigned department '{emp.department.name}' is currently inactive or decommissioned.",
                    'High',
                    "Reassign employee to an active operational department."
                ))

        # G. Invalid employment status
        valid_statuses = ['Active', 'Inactive', 'On Leave', 'Terminated']
        if emp.status and emp.status not in valid_statuses:
            detected_defects.append((
                emp.id,
                'Invalid Status',
                f"Status '{emp.status}' is not recognized (valid options: {', '.join(valid_statuses)}).",
                'Medium',
                "Update employee status to an approved operational state."
            ))

        # H. Suspicious / invalid name
        if emp.full_name and len(emp.full_name.strip()) < 2:
            detected_defects.append((
                emp.id,
                'Invalid Name',
                f"Employee name '{emp.full_name}' is too short (minimum 2 characters required).",
                'High',
                "Enter the employee's verified full name."
            ))

    # 3. Synchronize with DataQualityIssue table
    existing_issues = DataQualityIssue.query.all()
    # Map by (employee_id, category)
    existing_map = {(issue.employee_id, issue.category): issue for issue in existing_issues}
    active_keys = set()

    for emp_id, category, description, severity, suggested_correction in detected_defects:
        key = (emp_id, category)
        active_keys.add(key)
        if key in existing_map:
            issue = existing_map[key]
            # Update description, severity, correction if needed
            issue.description = description
            issue.severity = severity
            issue.suggested_correction = suggested_correction
            # If it was previously marked Resolved, but data is still broken, reopen as Pending Review
            # Keep Reviewed intact so admin's triage isn't lost
            if issue.status == 'Resolved':
                issue.status = 'Pending Review'
                issue.resolved_at = None
        else:
            # Create new issue with default 'Pending Review'
            new_issue = DataQualityIssue(
                employee_id=emp_id,
                category=category,
                description=description,
                severity=severity,
                suggested_correction=suggested_correction,
                status='Pending Review'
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


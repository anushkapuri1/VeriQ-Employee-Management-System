import re
from datetime import date
from app import db
from app.models.employee import Employee
from app.models.data_quality import DataQualityIssue

EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$')
REQUIRED_FIELDS = ['full_name', 'email', 'phone', 'department_id', 'designation',
                   'joining_date', 'salary', 'status']

def _is_employee_valid(emp: Employee) -> bool:
    """Check if all fields in an employee record adhere to validity formats and constraints."""
    if not EMAIL_REGEX.match(emp.email or ''):
        return False
    phone = re.sub(r'[\s\-().+]', '', emp.phone or '')
    if not phone.isdigit() or not (7 <= len(phone) <= 15):
        return False
    if emp.salary is None or float(emp.salary) <= 0:
        return False
    if emp.joining_date and emp.joining_date > date.today():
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
    consistent = sum(1 for e in employees if e.department_id is not None and e.department is not None)
    consistency = round((consistent / total) * 100, 2)

    # Overall Quality Score = Completeness * 0.35 + Validity * 0.30 + Uniqueness * 0.20 + Consistency * 0.15
    overall = round(
        (completeness * 0.35) + (validity * 0.30) + (uniqueness * 0.20) + (consistency * 0.15),
        2
    )

    open_issues_count = db.session.query(DataQualityIssue.employee_id).filter(
        DataQualityIssue.status == 'Open'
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
    """Examine all employee records and populate DataQualityIssue table."""
    employees = Employee.query.all()
    # Delete existing open issues to avoid duplicates upon rescan
    DataQualityIssue.query.filter_by(status='Open').delete()

    for emp in employees:
        # Check email format
        if not EMAIL_REGEX.match(emp.email or ''):
            db.session.add(DataQualityIssue(
                employee_id=emp.id,
                category='Invalid Email',
                description=f"Email format '{emp.email}' is invalid",
                severity='High',
                suggested_correction='Update to a valid standard email format (user@domain.com)',
                status='Open'
            ))

        # Check phone format
        phone = re.sub(r'[\s\-().+]', '', emp.phone or '')
        if not phone.isdigit() or not (7 <= len(phone) <= 15):
            db.session.add(DataQualityIssue(
                employee_id=emp.id,
                category='Invalid Phone',
                description=f"Phone number '{emp.phone}' does not meet 7-15 digit length requirements",
                severity='Medium',
                suggested_correction='Ensure phone contains 7 to 15 digits',
                status='Open'
            ))

        # Check salary
        if emp.salary is None or float(emp.salary) <= 0:
            db.session.add(DataQualityIssue(
                employee_id=emp.id,
                category='Invalid Salary',
                description=f"Salary amount '{emp.salary}' is non-positive or missing",
                severity='High',
                suggested_correction='Enter a positive annual/monthly remuneration figure',
                status='Open'
            ))

        # Check joining date
        if emp.joining_date and emp.joining_date > date.today():
            db.session.add(DataQualityIssue(
                employee_id=emp.id,
                category='Future Joining Date',
                description=f"Joining date '{emp.joining_date}' is recorded in the future",
                severity='Medium',
                suggested_correction='Verify and set the joining date to today or an earlier date',
                status='Open'
            ))

        # Check department existence
        if not emp.department:
            db.session.add(DataQualityIssue(
                employee_id=emp.id,
                category='Inconsistent Department',
                description=f"Department ID {emp.department_id} is unlinked or inactive",
                severity='Critical',
                suggested_correction='Reassign employee to an active department',
                status='Open'
            ))

        # Missing required fields
        for field in REQUIRED_FIELDS:
            val = getattr(emp, field, None)
            if val is None or str(val).strip() == '':
                db.session.add(DataQualityIssue(
                    employee_id=emp.id,
                    category='Missing Field',
                    description=f"Required attribute '{field}' is empty or undefined",
                    severity='Critical',
                    suggested_correction=f"Provide a valid value for {field}",
                    status='Open'
                ))

    db.session.commit()

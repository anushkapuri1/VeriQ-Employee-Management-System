import re
from datetime import date

EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$')
PHONE_REGEX = re.compile(r'^[\+]?[\d\s\-().]{7,20}$')

def validate_email(email: str) -> tuple[bool, str]:
    if not email:
        return False, 'Email is required'
    email = email.strip().lower()
    if not EMAIL_REGEX.match(email):
        return False, f"'{email}' is not a valid email address format"
    return True, ''

def validate_phone(phone: str) -> tuple[bool, str]:
    if not phone:
        return False, 'Phone number is required'
    cleaned = re.sub(r'[\s\-().+]', '', phone)
    if not cleaned.isdigit():
        return False, 'Phone must contain only digits, spaces, hyphens, parentheses, or a leading +'
    if len(cleaned) < 7 or len(cleaned) > 15:
        return False, f'Phone number must contain 7 to 15 digits (got {len(cleaned)})'
    return True, ''

def validate_salary(salary) -> tuple[bool, str]:
    if salary is None or str(salary).strip() == '':
        return False, 'Salary is required'
    try:
        s = float(salary)
    except (TypeError, ValueError):
        return False, 'Salary must be a valid numeric amount'
    if s <= 0:
        return False, f'Salary must be positive and greater than 0 (got {salary})'
    return True, ''

def validate_joining_date(joining_date_str: str) -> tuple[bool, str]:
    if not joining_date_str:
        return False, 'Joining date is required'
    try:
        d = date.fromisoformat(str(joining_date_str).strip())
    except ValueError:
        return False, f"'{joining_date_str}' is not a valid date (use YYYY-MM-DD format)"
    if d > date.today():
        return False, f'Joining date cannot be in the future (got {joining_date_str})'
    return True, ''

def validate_employee_data(data: dict, employee_id_to_exclude=None) -> dict:
    """Server-side employee data validation."""
    errors = {}
    normalized = {}

    # Full Name
    name = (data.get('full_name') or '').strip()
    if not name:
        errors['full_name'] = 'Full name is required'
    elif len(name) < 2:
        errors['full_name'] = 'Full name must be at least 2 characters'
    else:
        normalized['full_name'] = name

    # Email
    email = (data.get('email') or '').strip().lower()
    ok, msg = validate_email(email)
    if not ok:
        errors['email'] = msg
    else:
        normalized['email'] = email

    # Phone
    phone = (data.get('phone') or '').strip()
    ok, msg = validate_phone(phone)
    if not ok:
        errors['phone'] = msg
    else:
        normalized['phone'] = phone

    # Department ID
    dept_id = data.get('department_id')
    if not dept_id:
        errors['department_id'] = 'Department is required'
    else:
        try:
            normalized['department_id'] = int(dept_id)
        except (ValueError, TypeError):
            errors['department_id'] = 'Invalid department selected'

    # Designation
    designation = (data.get('designation') or '').strip()
    if not designation:
        errors['designation'] = 'Designation is required'
    else:
        normalized['designation'] = designation

    # Joining Date
    ok, msg = validate_joining_date(data.get('joining_date', ''))
    if not ok:
        errors['joining_date'] = msg
    else:
        normalized['joining_date'] = str(data['joining_date']).strip()

    # Salary
    ok, msg = validate_salary(data.get('salary'))
    if not ok:
        errors['salary'] = msg
    else:
        normalized['salary'] = float(data['salary'])

    # Employment Status
    status = (data.get('status') or 'Active').strip()
    valid_statuses = ['Active', 'Inactive', 'On Leave', 'Terminated']
    if status not in valid_statuses:
        status_options = ', '.join(valid_statuses)
        errors['status'] = f'Status must be one of: {status_options}'
    else:
        normalized['status'] = status

    return {'errors': errors, 'normalized': normalized}

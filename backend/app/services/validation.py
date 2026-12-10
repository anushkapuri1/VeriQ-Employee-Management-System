import re
from datetime import date
from app.utils.phone_helper import validate_and_normalize_phone, get_country_info, infer_country_from_phone, SUPPORTED_COUNTRIES

DISALLOWED_COMPANY_PLACEHOLDERS = {
    'test', 'testing', 'abc', 'xyz', 'asdf', 'demo', 'dummy', 'sample',
    'company123', 'test company', 'my company', 'company', 'admin', 'foo', 'bar',
    'qwerty', 'temp', 'placeholder'
}

def validate_company_name(name: str) -> tuple[bool, str, str]:
    """
    Strict Company Name Validation:
    - Trim whitespace and collapse multiple spaces
    - Length between 2 and 150 characters
    - Reject empty or whitespace-only
    - Reject numeric-only (e.g. '12345')
    - Reject punctuation-only (e.g. '---', '***')
    - Reject generic placeholder names ('test', 'abc', 'company123', etc.)
    - Support legitimate international company names, accents, and legal punctuation:
      e.g., 'Zenith Quality Labs, Inc.', 'Acme & Sons Ltd.', 'Société Générale'
    Returns: (is_valid, normalized_name, error_message)
    """
    if not name or not str(name).strip():
        return False, '', 'Company name is required'

    raw = str(name).strip()

    # Reject HTML or script injection
    if re.search(r'[<>]', raw) or re.search(r'(&lt;|&gt;|script|javascript:)', raw, re.IGNORECASE):
        return False, '', 'Company name cannot contain HTML or script injection'

    normalized = re.sub(r'\s+', ' ', raw)

    if len(normalized) < 2:
        return False, '', 'Company name must be at least 2 characters'
    if len(normalized) > 150:
        return False, '', 'Company name cannot exceed 150 characters'

    # Reject numeric-only (e.g. '12345', '987654')
    digits_and_symbols_only = re.sub(r'[\s\W_]', '', normalized)
    if normalized.isdigit() or (digits_and_symbols_only and digits_and_symbols_only.isdigit() and not any(c.isalpha() for c in normalized)):
        return False, '', 'Company name cannot be numbers only'

    # Reject punctuation-only (e.g. '---', '...', '///')
    if not any(c.isalnum() for c in normalized):
        return False, '', 'Company name cannot consist only of punctuation'

    # Reject placeholder/test names
    clean_lower = re.sub(r'[^a-z0-9]', '', normalized.lower())
    if clean_lower in DISALLOWED_COMPANY_PLACEHOLDERS or normalized.lower() in DISALLOWED_COMPANY_PLACEHOLDERS:
        return False, '', f"'{normalized}' is a reserved placeholder name; please provide a real registered company name"

    # Must contain at least one alphabetical letter
    if not any(c.isalpha() for c in normalized):
        return False, '', 'Company name must contain legitimate alphabetical characters'

    return True, normalized, ''

EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$')
PHONE_REGEX = re.compile(r'^[\+]?[\d\s\-().]{7,20}$')

def validate_full_name(name: str) -> tuple[bool, str, str]:
    """
    Strict Full Name validation:
    - Mandatory, non-empty, non-whitespace
    - Trims and normalizes multiple whitespace
    - Length between 2 and 100 characters
    - Rejects HTML/script tags
    - Rejects numbers-only, symbols-only, or names containing digits
    - Allows legitimate international names, accented/diacritic characters, spaces, hyphens, apostrophes, periods
    Returns: (is_valid, normalized_name, error_message)
    """
    if not name or not str(name).strip():
        return False, '', 'Full name is required'

    raw = str(name).strip()

    # Reject HTML or script injection
    if re.search(r'[<>]', raw) or re.search(r'(&lt;|&gt;|script|javascript:)', raw, re.IGNORECASE):
        return False, '', 'Full name cannot contain HTML tags or script injection'

    # Normalize multiple whitespace
    normalized = re.sub(r'\s+', ' ', raw)

    if len(normalized) < 2:
        return False, '', 'Full name must be at least 2 characters'
    if len(normalized) > 100:
        return False, '', 'Full name cannot exceed 100 characters'

    # Reject numbers
    if re.search(r'\d', normalized):
        return False, '', 'Full name cannot contain numbers'

    # Must contain at least one letter
    has_letter = any(c.isalpha() for c in normalized)
    if not has_letter:
        return False, '', 'Full name must contain legitimate alphabetical characters'

    # Check that all characters are letters, spaces, hyphens, apostrophes, or dots
    allowed_special = {' ', '-', "'", "’", ".", "·"}
    for c in normalized:
        if not c.isalpha() and c not in allowed_special:
            return False, '', f"Full name contains invalid character: '{c}'"

    return True, normalized, ''

def validate_email(email: str) -> tuple[bool, str]:
    if not email or not str(email).strip():
        return False, 'Email address is required'
    email = str(email).strip()
    if len(email) > 255:
        return False, 'Email address cannot exceed 255 characters'
    if len(email) < 5 or '@' not in email:
        return False, 'Please enter a valid email address'
    
    parts = email.split('@')
    if len(parts) != 2:
        return False, 'Please enter a valid email address'
    
    local, domain = parts[0], parts[1].lower()
    normalized = f"{local}@{domain}"

    if not EMAIL_REGEX.match(normalized):
        return False, f"'{email}' is not a valid email address format"
    return True, ''

def validate_phone(phone: str, country: str = 'India') -> tuple[bool, str]:
    if not phone:
        return False, 'Phone number is required'
    ok, _, err = validate_and_normalize_phone(phone, country)
    return ok, err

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
    ok_name, norm_name, msg_name = validate_full_name(data.get('full_name'))
    if not ok_name:
        errors['full_name'] = msg_name
    else:
        normalized['full_name'] = norm_name

    # Email
    email = (data.get('email') or '').strip().lower()
    ok, msg = validate_email(email)
    if not ok:
        errors['email'] = msg
    else:
        normalized['email'] = email

    # Phone & Country
    phone = (data.get('phone') or '').strip()
    country_input = (data.get('country') or '').strip()
    if not country_input and phone.startswith('+'):
        country_input = infer_country_from_phone(phone, default_country='India')
    elif not country_input:
        country_input = 'India'

    country_info = get_country_info(country_input)
    normalized['country'] = country_info['name']

    # Phone (validated against selected country)
    ok, norm_phone, msg = validate_and_normalize_phone(phone, country_info['name'])
    if not ok:
        errors['phone'] = msg
    else:
        normalized['phone'] = norm_phone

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

    # Salary Currency
    currency = (data.get('salary_currency') or country_info.get('currency', 'INR')).strip().upper()
    if currency not in ('INR', 'USD'):
        errors['salary_currency'] = 'Currency must be INR or USD'
    else:
        normalized['salary_currency'] = currency

    # Salary Period (Frequency: Annual or Monthly)
    period = (data.get('salary_period') or 'Annual').strip().capitalize()
    if period not in ('Annual', 'Monthly'):
        errors['salary_period'] = 'Salary period must be either Annual or Monthly'
    else:
        normalized['salary_period'] = period

    # Employment Status
    status = (data.get('status') or 'Active').strip()
    valid_statuses = ['Active', 'Inactive', 'On Leave', 'Terminated']
    if status not in valid_statuses:
        status_options = ', '.join(valid_statuses)
        errors['status'] = f'Status must be one of: {status_options}'
    else:
        normalized['status'] = status

    return {'errors': errors, 'normalized': normalized}

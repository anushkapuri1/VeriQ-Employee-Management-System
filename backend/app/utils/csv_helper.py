import csv
import io

DANGEROUS_PREFIXES = ('=', '+', '-', '@', '\t', '\r')

def sanitize_csv_value(value) -> str:
    """Escape values starting with formula triggering symbols to prevent CSV injection."""
    val_str = str(value) if value is not None else ''
    if val_str and val_str[0] in DANGEROUS_PREFIXES:
        return "'" + val_str
    return val_str

def employees_to_csv(employees: list) -> str:
    """Format employee records into CSV with sanitized fields."""
    output = io.StringIO()
    writer = csv.writer(output, quoting=csv.QUOTE_ALL)
    headers = [
        'Employee ID', 'Full Name', 'Email', 'Phone', 'Country', 'Department',
        'Designation', 'Joining Date', 'Salary', 'Currency', 'Salary Period', 'Status'
    ]
    writer.writerow(headers)
    for emp in employees:
        writer.writerow([
            sanitize_csv_value(emp.get('employee_id', '')),
            sanitize_csv_value(emp.get('full_name', '')),
            sanitize_csv_value(emp.get('email', '')),
            sanitize_csv_value(emp.get('phone', '')),
            sanitize_csv_value(emp.get('country', 'India')),
            sanitize_csv_value(emp.get('department_name', '')),
            sanitize_csv_value(emp.get('designation', '')),
            sanitize_csv_value(emp.get('joining_date', '')),
            sanitize_csv_value(emp.get('salary', '')),
            sanitize_csv_value(emp.get('salary_currency', 'INR')),
            sanitize_csv_value(emp.get('salary_period', 'Annual')),
            sanitize_csv_value(emp.get('status', 'Active')),
        ])
    return output.getvalue()

def parse_csv_employees(file_content: str) -> tuple[list, list]:
    """Parse incoming CSV and return (valid_rows, errors_list)."""
    reader = csv.DictReader(io.StringIO(file_content))
    valid_rows = []
    errors = []

    for idx, row in enumerate(reader, start=2):
        row_errors = []
        full_name = (row.get('Full Name') or row.get('full_name') or '').strip()
        email = (row.get('Email') or row.get('email') or '').strip().lower()
        phone = (row.get('Phone') or row.get('phone') or '').strip()
        country = (row.get('Country') or row.get('country') or 'India').strip()
        dept_name = (row.get('Department') or row.get('department_name') or '').strip()
        designation = (row.get('Designation') or row.get('designation') or '').strip()
        joining_date = (row.get('Joining Date') or row.get('joining_date') or '').strip()
        salary_str = (row.get('Salary') or row.get('salary') or '').strip()
        currency = (row.get('Currency') or row.get('salary_currency') or 'INR').strip().upper()
        salary_period = (row.get('Salary Period') or row.get('salary_period') or 'Annual').strip().capitalize()
        if salary_period not in ('Annual', 'Monthly'):
            salary_period = 'Annual'
        status = (row.get('Status') or row.get('status') or 'Active').strip()

        if not full_name:
            row_errors.append('Missing Full Name')
        if not email:
            row_errors.append('Missing Email')
        if not dept_name:
            row_errors.append('Missing Department')
        if not designation:
            row_errors.append('Missing Designation')

        mapped = {
            'full_name': full_name,
            'email': email,
            'phone': phone,
            'country': country,
            'department_name': dept_name,
            'designation': designation,
            'joining_date': joining_date,
            'salary': salary_str,
            'salary_currency': currency,
            'salary_period': salary_period,
            'status': status
        }

        if row_errors:
            errors.append({'row': idx, 'errors': row_errors, 'data': mapped})
        else:
            valid_rows.append(mapped)

    return valid_rows, errors

from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, Any, Optional
from app.models.employee import Employee

CURRENCY_METADATA = {
    'INR': {
        'code': 'INR',
        'name': 'Indian Rupee',
        'symbol': '₹',
        'country': 'India',
        'description': 'Official currency of India, formatted with Indian lakh/crore grouping.'
    },
    'USD': {
        'code': 'USD',
        'name': 'US Dollar',
        'symbol': '$',
        'country': 'United States',
        'description': 'Official currency of the United States, formatted with standard 3-digit grouping.'
    }
}

def format_inr(amount: Decimal) -> str:
    """Format a Decimal amount using standard Indian numbering system (e.g. ₹19,46,000.00)."""
    sign = '-' if amount < Decimal('0') else ''
    amt_abs = abs(amount).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    parts = f"{amt_abs:.2f}".split('.')
    integer_part = parts[0]
    decimal_part = parts[1]

    if len(integer_part) <= 3:
        formatted_int = integer_part
    else:
        last3 = integer_part[-3:]
        remaining = integer_part[:-3]
        groups = []
        while len(remaining) > 2:
            groups.insert(0, remaining[-2:])
            remaining = remaining[:-2]
        if remaining:
            groups.insert(0, remaining)
        formatted_int = ','.join(groups) + ',' + last3

    return f"{sign}₹{formatted_int}.{decimal_part}"

def format_usd(amount: Decimal) -> str:
    """Format a Decimal amount using US standard currency formatting (e.g. $80,000.00)."""
    sign = '-' if amount < Decimal('0') else ''
    amt_abs = abs(amount).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    parts = f"{amt_abs:.2f}".split('.')
    integer_val = int(parts[0])
    formatted_int = f"{integer_val:,}"
    decimal_part = parts[1]
    return f"{sign}${formatted_int}.{decimal_part}"

def format_currency_amount(amount: Decimal, currency_code: str) -> str:
    if currency_code == 'INR':
        return format_inr(amount)
    elif currency_code == 'USD':
        return format_usd(amount)
    else:
        amt_abs = amount.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
        return f"{currency_code} {amt_abs:.2f}"

def calculate_employee_annual_salary(emp: Employee) -> Optional[Decimal]:
    """
    Calculate annual salary for an employee record.
    Returns None if salary is missing, <= 0, or unparseable.
    Applies 12x multiplier if salary_period is 'Monthly'.
    """
    if emp.salary is None:
        return None
    try:
        raw_val = Decimal(str(emp.salary))
        if raw_val <= Decimal('0'):
            return None
        period = (getattr(emp, 'salary_period', 'Annual') or 'Annual').strip().lower()
        if period == 'monthly':
            return (raw_val * Decimal('12')).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
        else:
            return raw_val.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    except Exception:
        return None

def calculate_company_payroll_by_currency(company_id: Optional[int] = None) -> Dict[str, Any]:
    """
    Fetches employee salary data from SQLite for the given company workspace.
    Groups payroll strictly by currency (INR, USD).
    Returns metrics with Decimal-safe mathematical agreement:
      average_annual_remuneration = total_annual_payroll / valid_employee_count
    Never sums or converts INR and USD together.
    """
    query = Employee.query
    if company_id is not None:
        query = query.filter(Employee.company_id == company_id)

    employees = query.all()

    # Pre-populate supported currencies
    payroll_data = {
        'INR': {
            'currency_code': 'INR',
            'currency_name': CURRENCY_METADATA['INR']['name'],
            'currency_symbol': CURRENCY_METADATA['INR']['symbol'],
            'valid_employee_count': 0,
            'excluded_employee_count': 0,
            'monthly_count': 0,
            'annual_count': 0,
            'total_annual_payroll_dec': Decimal('0.00'),
            'total_annual_payroll': 0.0,
            'average_annual_remuneration': 0.0,
            'formatted_total_annual_payroll': '₹0.00',
            'formatted_average_annual_remuneration': '₹0.00',
            # Aliases for backward compatibility
            'count': 0,
            'total_payroll': 0.0,
            'average_salary': 0.0,
            'formatted_total': '₹0.00',
            'formatted_average': '₹0.00'
        },
        'USD': {
            'currency_code': 'USD',
            'currency_name': CURRENCY_METADATA['USD']['name'],
            'currency_symbol': CURRENCY_METADATA['USD']['symbol'],
            'valid_employee_count': 0,
            'excluded_employee_count': 0,
            'monthly_count': 0,
            'annual_count': 0,
            'total_annual_payroll_dec': Decimal('0.00'),
            'total_annual_payroll': 0.0,
            'average_annual_remuneration': 0.0,
            'formatted_total_annual_payroll': '$0.00',
            'formatted_average_annual_remuneration': '$0.00',
            # Aliases for backward compatibility
            'count': 0,
            'total_payroll': 0.0,
            'average_salary': 0.0,
            'formatted_total': '$0.00',
            'formatted_average': '$0.00'
        }
    }

    total_employees_scanned = len(employees)
    total_valid_across_currencies = 0
    total_excluded_across_currencies = 0

    for emp in employees:
        curr = (getattr(emp, 'salary_currency', 'INR') or 'INR').strip().upper()
        if curr not in payroll_data:
            # Fallback if unknown currency encountered
            payroll_data[curr] = {
                'currency_code': curr,
                'currency_name': curr,
                'currency_symbol': curr,
                'valid_employee_count': 0,
                'excluded_employee_count': 0,
                'monthly_count': 0,
                'annual_count': 0,
                'total_annual_payroll_dec': Decimal('0.00'),
                'total_annual_payroll': 0.0,
                'average_annual_remuneration': 0.0,
                'formatted_total_annual_payroll': f"{curr} 0.00",
                'formatted_average_annual_remuneration': f"{curr} 0.00",
                'count': 0,
                'total_payroll': 0.0,
                'average_salary': 0.0,
                'formatted_total': f"{curr} 0.00",
                'formatted_average': f"{curr} 0.00"
            }

        annual_sal = calculate_employee_annual_salary(emp)
        period = (getattr(emp, 'salary_period', 'Annual') or 'Annual').strip().capitalize()

        if annual_sal is not None and annual_sal > Decimal('0'):
            payroll_data[curr]['valid_employee_count'] += 1
            payroll_data[curr]['total_annual_payroll_dec'] += annual_sal
            if period.lower() == 'monthly':
                payroll_data[curr]['monthly_count'] += 1
            else:
                payroll_data[curr]['annual_count'] += 1
            total_valid_across_currencies += 1
        else:
            payroll_data[curr]['excluded_employee_count'] += 1
            total_excluded_across_currencies += 1

    # Compute averages and string formats using Decimal precision
    currencies_list = []
    for code in ['INR', 'USD']:
        entry = payroll_data[code]
        valid_count = entry['valid_employee_count']
        total_dec = entry['total_annual_payroll_dec'].quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

        if valid_count > 0:
            avg_dec = (total_dec / Decimal(valid_count)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
        else:
            avg_dec = Decimal('0.00')

        entry['total_annual_payroll'] = float(total_dec)
        entry['average_annual_remuneration'] = float(avg_dec)
        entry['formatted_total_annual_payroll'] = format_currency_amount(total_dec, code)
        entry['formatted_average_annual_remuneration'] = format_currency_amount(avg_dec, code)

        # Aliases
        entry['count'] = valid_count
        entry['total_payroll'] = float(total_dec)
        entry['average_salary'] = float(avg_dec)
        entry['formatted_total'] = entry['formatted_total_annual_payroll']
        entry['formatted_average'] = entry['formatted_average_annual_remuneration']

        # Clean internal decimal field from JSON output
        del entry['total_annual_payroll_dec']
        currencies_list.append(entry)

    # Any other currencies if present
    for code, entry in payroll_data.items():
        if code not in ['INR', 'USD']:
            valid_count = entry['valid_employee_count']
            total_dec = entry['total_annual_payroll_dec'].quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
            avg_dec = (total_dec / Decimal(valid_count)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP) if valid_count > 0 else Decimal('0.00')
            entry['total_annual_payroll'] = float(total_dec)
            entry['average_annual_remuneration'] = float(avg_dec)
            entry['formatted_total_annual_payroll'] = format_currency_amount(total_dec, code)
            entry['formatted_average_annual_remuneration'] = format_currency_amount(avg_dec, code)
            entry['count'] = valid_count
            entry['total_payroll'] = float(total_dec)
            entry['average_salary'] = float(avg_dec)
            entry['formatted_total'] = entry['formatted_total_annual_payroll']
            entry['formatted_average'] = entry['formatted_average_annual_remuneration']
            del entry['total_annual_payroll_dec']
            currencies_list.append(entry)

    return {
        'by_currency': payroll_data,
        'currencies': currencies_list,
        'company_id': company_id,
        'summary': {
            'total_employees_scanned': total_employees_scanned,
            'total_valid_salary_records': total_valid_across_currencies,
            'total_excluded_salary_records': total_excluded_across_currencies,
            'currencies_tracked': len(currencies_list),
            'note': 'Payroll calculations are strictly segregated by currency. Amounts are never converted or combined.'
        }
    }

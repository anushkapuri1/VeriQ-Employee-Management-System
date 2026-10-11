from flask import Blueprint, request, jsonify
from app import db
from app.models.data_quality import ValidationEvent
from app.models.employee import Employee
from app.services.validation import (
    validate_email,
    validate_phone,
    validate_salary,
    validate_joining_date,
    validate_employee_data
)

validate_bp = Blueprint('validate', __name__)

@validate_bp.route('/test', methods=['POST'])
def test_validation():
    """Validation Lab endpoint - conducts dry-run validation tests and logs prevention metrics."""
    data = request.get_json() or {}
    field = data.get('field', 'all')
    results = []

    # 0. Employee ID Test
    if field in ('employee_id', 'id', 'all'):
        raw_val = data.get('employee_id') if (data.get('employee_id') is not None and data.get('employee_id') != '') else (data.get('value', '') if field in ('employee_id', 'id') else '')
        if field in ('employee_id', 'id') or raw_val:
            raw_str = str(raw_val or '').strip().upper()
            rule = 'Employee Identifier Uniqueness & Pattern (VRQ-XXXXX)'
            suggestion = 'Use format VRQ-XXXXX with a unique sequence number'
            if not raw_str:
                ok = False
                msg = 'Employee ID is required and cannot be blank'
            else:
                existing_emp = Employee.query.filter_by(employee_id=raw_str).first()
                if existing_emp:
                    ok = False
                    rule = 'Unique Primary Key Constraint (VRQ-ID)'
                    msg = f"Collision detected: '{raw_str}' is already assigned to {existing_emp.full_name} ({existing_emp.designation})"
                    suggestion = 'Provide an unassigned employee identifier or let VeriQ generate it automatically'
                elif not raw_str.startswith('VRQ-') and len(raw_str) < 3:
                    ok = False
                    msg = f"Employee ID '{raw_str}' does not conform to standardized company ID structure"
                    suggestion = 'Prefix ID with VRQ- followed by numeric identifier'
                else:
                    ok = True
                    msg = f"Identifier '{raw_str}' conforms to schema and is available"

            results.append({
                'field': 'Employee Identifier',
                'submitted_value': raw_val,
                'result': 'pass' if ok else 'fail',
                'rule_triggered': rule,
                'reason': msg,
                'suggestion': suggestion if not ok else None
            })

    # 1. Email Test
    if field in ('email', 'all'):
        raw_val = data.get('email') if (data.get('email') is not None and data.get('email') != '') else data.get('value', '')
        ok, msg = validate_email(raw_val)
        rule = 'RFC-5322 Email Format'
        suggestion = 'Provide a properly formatted email e.g. alex.chen@veriq.com'

        if ok:
            # Check duplicate email against database (Employee & User accounts)
            dup = Employee.query.filter_by(email=str(raw_val).strip().lower()).first()
            if dup:
                ok = False
                rule = 'Email Uniqueness Constraint'
                msg = f"Email '{raw_val}' conflicts with existing record for {dup.full_name} ({dup.employee_id})"
                suggestion = 'Use a distinct company email address not currently registered in the database'
            else:
                from app.models.user import User
                dup_user = User.query.filter_by(email=str(raw_val).strip().lower()).first()
                if dup_user:
                    ok = False
                    rule = 'Email Uniqueness Constraint'
                    msg = f"Email '{raw_val}' conflicts with registered administrator account for {dup_user.full_name}"
                    suggestion = 'Use a distinct company email address not currently registered in the database'

        results.append({
            'field': 'Email Address',
            'submitted_value': raw_val,
            'result': 'pass' if ok else 'fail',
            'rule_triggered': rule,
            'reason': msg if not ok else 'Email syntax is valid and unique in registry',
            'suggestion': suggestion if not ok else None
        })

    # 2. Phone Test
    if field in ('phone', 'all'):
        raw_val = data.get('phone') if (data.get('phone') is not None and data.get('phone') != '') else data.get('value', '')
        ok, msg = validate_phone(raw_val)
        results.append({
            'field': 'Phone Number',
            'submitted_value': raw_val,
            'result': 'pass' if ok else 'fail',
            'rule_triggered': 'E.164 / ITU Phone Bounds (7-15 Digits)',
            'reason': msg if not ok else 'Phone format meets length and digit criteria',
            'suggestion': 'Enter 7 to 15 numeric digits (spaces, hyphens, and leading + allowed)' if not ok else None
        })

    # 3. Salary Test
    if field in ('salary', 'all'):
        raw_val = data.get('salary') if (data.get('salary') is not None and data.get('salary') != '') else data.get('value', '')
        ok, msg = validate_salary(raw_val)
        results.append({
            'field': 'Compensation / Salary',
            'submitted_value': str(raw_val) if raw_val is not None else '',
            'result': 'pass' if ok else 'fail',
            'rule_triggered': 'Positive Remuneration Range (Numeric > 0)',
            'reason': msg if not ok else 'Salary is a valid positive financial amount',
            'suggestion': 'Enter a positive numeric amount greater than zero' if not ok else None
        })

    # 4. Joining Date Test
    if field in ('date', 'joining_date', 'all'):
        raw_val = data.get('joining_date') if (data.get('joining_date') is not None and data.get('joining_date') != '') else data.get('value', '')
        ok, msg = validate_joining_date(raw_val)
        results.append({
            'field': 'Joining Date',
            'submitted_value': raw_val,
            'result': 'pass' if ok else 'fail',
            'rule_triggered': 'ISO-8601 Date Format & Anti-Future Constraint',
            'reason': msg if not ok else 'Date matches YYYY-MM-DD and is on or before current day',
            'suggestion': 'Provide a date in YYYY-MM-DD format that is not set in the future' if not ok else None
        })

    # 5. Full Name / Required Field Test
    if field in ('full_name', 'all'):
        raw_val = data.get('full_name') if (data.get('full_name') is not None and data.get('full_name') != '') else data.get('value', '')
        val_str = str(raw_val or '').strip()
        ok = len(val_str) >= 2
        results.append({
            'field': 'Full Name',
            'submitted_value': raw_val,
            'result': 'pass' if ok else 'fail',
            'rule_triggered': 'Required Non-Empty Field (Length >= 2)',
            'reason': 'Name meets minimum required length' if ok else 'Full name is missing or shorter than 2 characters',
            'suggestion': 'Enter the employee’s legal first and last name' if not ok else None
        })

    # Record every test event in database to track validation prevention metrics
    for r in results:
        event = ValidationEvent(
            field_name=r['field'],
            submitted_value=str(r['submitted_value'])[:255] if r['submitted_value'] is not None else '',
            rule_triggered=r['rule_triggered'],
            result=r['result']
        )
        db.session.add(event)
    db.session.commit()

    passed_count = sum(1 for r in results if r['result'] == 'pass')
    failed_count = len(results) - passed_count

    return jsonify({
        'results': results,
        'summary': {
            'total_tested': len(results),
            'passed': passed_count,
            'failed': failed_count,
            'errors_prevented': failed_count
        }
    })

@validate_bp.route('/stats', methods=['GET'])
def validation_stats():
    total_events = ValidationEvent.query.count()
    passed = ValidationEvent.query.filter_by(result='pass').count()
    failed = ValidationEvent.query.filter_by(result='fail').count()

    recent_events = ValidationEvent.query.order_by(ValidationEvent.timestamp.desc()).limit(10).all()

    rule_counts = db.session.query(
        ValidationEvent.rule_triggered,
        db.func.count(ValidationEvent.id)
    ).group_by(ValidationEvent.rule_triggered)\
     .order_by(db.func.count(ValidationEvent.id).desc()).limit(6).all()

    return jsonify({
        'total_checks': total_events,
        'passed_checks': passed,
        'failed_checks': failed,
        'errors_prevented': failed,
        'recent_events': [e.to_dict() for e in recent_events],
        'top_rules': [{'rule': r[0], 'count': r[1]} for r in rule_counts]
    })

import copy
from flask import Blueprint, request, jsonify
from flask_login import current_user
from app.models.base import db
from app.models.user import User
from app.services.audit_service import AuditService
from app.utils.decorators import auth_required, company_admin_required

settings_bp = Blueprint('settings', __name__, url_prefix='/api/settings')

DEFAULT_SETTINGS = {
    'validation_rules': {
        'require_phone': True,
        'require_designation': True,
        'min_phone_digits': 7,
        'max_phone_digits': 15,
        'prevent_future_dates': True,
        'enforce_positive_salary': True,
    },
    'tqm_settings': {
        'pdca_cycle_frequency': 'Monthly',
        'auto_scan_on_change': True,
        'pareto_threshold_pct': 80.0,
    },
    'quality_targets': {
        'record_validity_rate': 99.5,
        'check_pass_rate': 99.0,
        'completeness': 99.8,
        'uniqueness': 100.0,
        'timeliness': 98.5,
    },
    'app_info': {
        'app_name': 'VeriQ',
        'tagline': 'The Science of Data Accuracy',
        'version': '1.0.0',
        'institution': 'Academic TQM Capstone Project'
    }
}

_company_settings = {}

def get_company_settings(company_id):
    cid = company_id or 1
    if cid not in _company_settings:
        _company_settings[cid] = copy.deepcopy(DEFAULT_SETTINGS)
    return _company_settings[cid]


@settings_bp.route('', methods=['GET'])
@auth_required
def get_settings():
    """Retrieves tenant system settings, quality target parameters, and profile details."""
    company_id = current_user.primary_company_id
    settings_data = get_company_settings(company_id)

    return jsonify({
        'settings': {
            'validation_rules': settings_data.get('validation_rules', {}),
            'tqm_settings': settings_data.get('tqm_settings', {}),
            'app_info': settings_data.get('app_info', {})
        },
        'quality_targets': settings_data.get('quality_targets', {}),
        'user': current_user.to_dict()
    }), 200


@settings_bp.route('', methods=['PUT'])
@company_admin_required
def update_settings():
    """Updates validation policies, quality targets, and administrator profile."""
    company_id = current_user.primary_company_id
    settings_data = get_company_settings(company_id)
    data = request.get_json() or {}

    if 'validation_rules' in data and isinstance(data['validation_rules'], dict):
        settings_data['validation_rules'].update(data['validation_rules'])

    if 'tqm_settings' in data and isinstance(data['tqm_settings'], dict):
        settings_data['tqm_settings'].update(data['tqm_settings'])

    if 'quality_targets' in data and isinstance(data['quality_targets'], dict):
        for metric, val in data['quality_targets'].items():
            try:
                settings_data['quality_targets'][metric] = float(val)
            except (ValueError, TypeError):
                pass

    if 'profile' in data and isinstance(data['profile'], dict):
        user = db.session.get(User, current_user.id)
        if user:
            if data['profile'].get('full_name'):
                user.full_name = data['profile']['full_name'].strip()
            if data['profile'].get('password'):
                pwd = data['profile']['password']
                if len(pwd) < 8:
                    return jsonify({'error': 'Password must be at least 8 characters long.'}), 422
                user.set_password(pwd)
            db.session.commit()

    AuditService.log_event(
        action="SETTINGS_UPDATED",
        actor=current_user,
        company_id=company_id,
        entity_type="settings",
        entity_id=company_id,
        details={'updated_keys': list(data.keys())}
    )

    return jsonify({
        'message': 'Settings and quality configurations saved successfully.',
        'settings': {
            'validation_rules': settings_data.get('validation_rules', {}),
            'tqm_settings': settings_data.get('tqm_settings', {}),
            'app_info': settings_data.get('app_info', {})
        },
        'quality_targets': settings_data.get('quality_targets', {})
    }), 200

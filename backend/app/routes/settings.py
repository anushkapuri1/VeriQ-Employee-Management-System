from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from flask_login import current_user
from app.models.base import db
from app.models.user import User
from app.models.industry import CompanySettingsRecord
from app.services.audit_service import AuditService
from app.utils.decorators import auth_required, company_admin_required

settings_bp = Blueprint('settings', __name__, url_prefix='/api/settings')

DEFAULT_VALIDATION_RULES = {
    'require_phone': True,
    'require_designation': True,
    'min_phone_digits': 7,
    'max_phone_digits': 15,
    'prevent_future_dates': True,
    'enforce_positive_salary': True,
}
DEFAULT_TQM_SETTINGS = {
    'pdca_cycle_frequency': 'Monthly',
    'auto_scan_on_change': True,
    'pareto_threshold_pct': 80.0,
}
DEFAULT_QUALITY_TARGETS = {
    'record_validity_rate': 99.5,
    'check_pass_rate': 99.0,
    'completeness': 99.8,
    'uniqueness': 100.0,
    'timeliness': 98.5,
}
APP_INFO = {
    'app_name': 'VeriQ',
    'tagline': 'One Platform. Multiple Industries. One Standard of Data Accuracy.',
    'version': '3.0.0',
    'institution': 'Multi-Industry Enterprise SaaS EMS'
}


def get_company_settings(company_id):
    if not company_id:
        return {
            'validation_rules': dict(DEFAULT_VALIDATION_RULES),
            'tqm_settings': dict(DEFAULT_TQM_SETTINGS),
            'quality_targets': dict(DEFAULT_QUALITY_TARGETS),
            'app_info': dict(APP_INFO),
        }
    rec = CompanySettingsRecord.query.filter_by(company_id=company_id).first()
    if not rec:
        rec = CompanySettingsRecord(
            company_id=company_id,
            validation_rules_json=dict(DEFAULT_VALIDATION_RULES),
            tqm_settings_json=dict(DEFAULT_TQM_SETTINGS),
            quality_targets_json=dict(DEFAULT_QUALITY_TARGETS),
        )
        db.session.add(rec)
        db.session.commit()
    return {
        'validation_rules': rec.validation_rules_json or dict(DEFAULT_VALIDATION_RULES),
        'tqm_settings': rec.tqm_settings_json or dict(DEFAULT_TQM_SETTINGS),
        'quality_targets': rec.quality_targets_json or dict(DEFAULT_QUALITY_TARGETS),
        'app_info': dict(APP_INFO),
        '_record': rec,
    }


@settings_bp.route('', methods=['GET'])
@auth_required
def get_settings():
    """Retrieves persistent PostgreSQL tenant settings, quality targets, and profile details."""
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
    """Persists validation policies, quality targets, and administrator profile in PostgreSQL."""
    company_id = current_user.primary_company_id
    settings_data = get_company_settings(company_id)
    rec = settings_data.get('_record')
    data = request.get_json() or {}

    if rec:
        if 'validation_rules' in data and isinstance(data['validation_rules'], dict):
            vr = dict(rec.validation_rules_json or DEFAULT_VALIDATION_RULES)
            vr.update(data['validation_rules'])
            rec.validation_rules_json = vr

        if 'tqm_settings' in data and isinstance(data['tqm_settings'], dict):
            ts = dict(rec.tqm_settings_json or DEFAULT_TQM_SETTINGS)
            ts.update(data['tqm_settings'])
            rec.tqm_settings_json = ts

        if 'quality_targets' in data and isinstance(data['quality_targets'], dict):
            qt = dict(rec.quality_targets_json or DEFAULT_QUALITY_TARGETS)
            for metric, val in data['quality_targets'].items():
                try:
                    qt[metric] = float(val)
                except (ValueError, TypeError):
                    pass
            rec.quality_targets_json = qt
        rec.updated_at = datetime.now(timezone.utc)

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

    refreshed = get_company_settings(company_id)
    return jsonify({
        'message': 'Settings and quality configurations saved to database.',
        'settings': {
            'validation_rules': refreshed.get('validation_rules', {}),
            'tqm_settings': refreshed.get('tqm_settings', {}),
            'app_info': refreshed.get('app_info', {})
        },
        'quality_targets': refreshed.get('quality_targets', {})
    }), 200

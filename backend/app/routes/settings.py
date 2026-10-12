from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from app import db
from app.models.data_quality import QualityTarget
from app.models.user import User
from app.utils.auth_decorators import roles_required

settings_bp = Blueprint('settings', __name__)

# Default system settings cache
_system_settings = {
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
    'app_info': {
        'app_name': 'VeriQ',
        'tagline': 'The Science of Data Accuracy',
        'version': '1.0.0',
        'institution': 'Academic TQM Capstone Project'
    }
}

@settings_bp.route('', methods=['GET'])
@login_required
def get_settings():
    targets = QualityTarget.query.all()
    targets_dict = {t.metric_name: float(t.target_value) for t in targets}
    return jsonify({
        'settings': _system_settings,
        'quality_targets': targets_dict,
        'user': current_user.to_dict() if hasattr(current_user, 'to_dict') else None
    })

@settings_bp.route('', methods=['PUT'])
@roles_required('admin')
def update_settings():
    data = request.get_json() or {}

    if 'validation_rules' in data:
        _system_settings['validation_rules'].update(data['validation_rules'])

    if 'tqm_settings' in data:
        _system_settings['tqm_settings'].update(data['tqm_settings'])

    if 'quality_targets' in data:
        for metric, val in data['quality_targets'].items():
            try:
                target = QualityTarget.query.filter_by(metric_name=metric).first()
                if target:
                    target.target_value = float(val)
                else:
                    target = QualityTarget(metric_name=metric, target_value=float(val))
                    db.session.add(target)
            except (ValueError, TypeError):
                pass
        db.session.commit()

    if 'profile' in data and hasattr(current_user, 'id'):
        user = db.session.get(User, current_user.id)
        if user:
            if data['profile'].get('full_name'):
                user.full_name = data['profile']['full_name'].strip()
            if data['profile'].get('password'):
                user.set_password(data['profile']['password'])
            db.session.commit()

    targets = QualityTarget.query.all()
    targets_dict = {t.metric_name: float(t.target_value) for t in targets}

    return jsonify({
        'settings': _system_settings,
        'quality_targets': targets_dict,
        'message': 'Settings and quality configurations saved successfully'
    })

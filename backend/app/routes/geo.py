from flask import Blueprint, request, jsonify
from app.services.location_service import LocationService


geo_bp = Blueprint('geo', __name__, url_prefix='/api/geo')


@geo_bp.route('/states', methods=['GET'])
def list_states():
    """Returns verified states / union territories / regions for the selected country."""
    country = (request.args.get('country') or 'India').strip()
    return jsonify(LocationService.get_states(country)), 200


@geo_bp.route('/districts', methods=['GET'])
def list_districts():
    """Returns districts belonging strictly to the selected country & state."""
    country = (request.args.get('country') or 'India').strip()
    state = (request.args.get('state') or '').strip()
    if not state:
        return jsonify({'error': 'State parameter is required.', 'districts': [], 'has_districts': False}), 400
    return jsonify(LocationService.get_districts(country, state)), 200


@geo_bp.route('/cities', methods=['GET'])
def list_cities():
    """Returns cities / towns belonging to the selected country, state & district."""
    country = (request.args.get('country') or 'India').strip()
    state = (request.args.get('state') or '').strip()
    district = (request.args.get('district') or '').strip()
    if not state:
        return jsonify({'error': 'State parameter is required.', 'cities': []}), 400
    return jsonify(LocationService.get_cities(country, state, district)), 200


@geo_bp.route('/validate-pincode', methods=['GET'])
def validate_pincode():
    """Validates postal/PIN format and cross-checks Indian PIN against State & District."""
    country = (request.args.get('country') or 'India').strip()
    state = (request.args.get('state') or '').strip()
    district = (request.args.get('district') or '').strip()
    city = (request.args.get('city') or '').strip()
    pincode = (request.args.get('pincode') or '').strip()

    res = LocationService.validate_pincode(
        country=country,
        state=state,
        district=district,
        city=city,
        pincode=pincode,
        allow_external=True,
    )
    status = 200 if res.get('valid') else 400
    return jsonify(res), status

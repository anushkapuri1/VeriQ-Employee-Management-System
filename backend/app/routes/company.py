from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from flask_login import current_user
from app.models.base import db
from app.models.company import Company
from app.services.audit_service import AuditService
from app.utils.decorators import auth_required, company_admin_required

company_bp = Blueprint('company', __name__, url_prefix='/api/company')

@company_bp.route('', methods=['GET'])
@auth_required
def get_company():
    """Returns current user's primary company details."""
    company = current_user.primary_company
    if not company:
        return jsonify({'error': 'No company associated with account.'}), 404
    return jsonify({'company': company.to_dict()}), 200

@company_bp.route('', methods=['PUT', 'PATCH'])
@company_admin_required
def update_company():
    """Updates company profile settings. Company Administrator only."""
    company = current_user.primary_company
    if not company:
        return jsonify({'error': 'Company not found.'}), 404

    data = request.get_json() or {}
    if 'name' in data:
        name = (data['name'] or '').strip()
        if not name: return jsonify({'error': 'Company name cannot be blank.'}), 400
        company.name = name

    if 'legal_name' in data:
        company.legal_name = (data['legal_name'] or '').strip() or None
    if 'registration_number' in data:
        company.registration_number = (data['registration_number'] or '').strip() or None
    if 'tax_id' in data:
        company.tax_id = (data['tax_id'] or '').strip() or None
    if 'industry' in data:
        company.industry = (data['industry'] or '').strip() or None
    if 'address' in data:
        company.address = (data['address'] or '').strip() or None

    company.updated_at = datetime.now(timezone.utc)
    db.session.commit()

    AuditService.log_event(
        action="COMPANY_SETTINGS_UPDATED",
        actor=current_user,
        company_id=company.id,
        entity_type="company",
        entity_id=company.id,
        details={'name': company.name}
    )

    return jsonify({'message': 'Company settings updated.', 'company': company.to_dict()}), 200

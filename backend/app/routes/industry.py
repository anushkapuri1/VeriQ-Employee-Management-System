from datetime import datetime, date, timezone
from flask import Blueprint, request, jsonify
from flask_login import current_user
from sqlalchemy import func
from app.models.base import db
from app.models.company import Company
from app.models.department import Department
from app.models.employee import Employee
from app.models.industry import CompanyIndustryConfig, CompanyLocation
from app.models.workforce_ops import (
    Skill, EmployeeSkill, EmployeeCertification, ProjectTeam,
    WorkAssignment, Shift, AttendanceRecord, LeaveRequest
)
from app.models.defect import DataDefect
from app.models.enums import DefectStatus
from app.services.industry_engine import IndustryEngine
from app.services.audit_service import AuditService
from app.utils.decorators import auth_required, company_admin_required, hr_manager_required, permission_required
from app.utils.tenant import get_current_company_id

industry_bp = Blueprint('industry', __name__, url_prefix='/api/industry')


@industry_bp.route('/templates', methods=['GET'])
def list_industry_templates():
    """Publicly accessible catalog of supported industry templates for registration & workspace config."""
    return jsonify({'templates': IndustryEngine.get_templates_catalog()}), 200


@industry_bp.route('/workspace', methods=['GET'])
@auth_required
def get_workspace_config():
    """Returns the authenticated company's active industry configuration, terminology, modules & custom fields."""
    company_id = current_user.primary_company_id
    if not company_id:
        return jsonify({'config': None, 'message': 'Platform admin or unassigned user'}), 200
    company = db.session.get(Company, company_id)
    if not company:
        return jsonify({'error': 'Company not found.'}), 404
    cfg = IndustryEngine.get_or_create_config(company)
    return jsonify({
        'company': company.to_dict(),
        'config': cfg.to_dict(),
        'available_templates': IndustryEngine.get_templates_catalog(),
    }), 200


@industry_bp.route('/config', methods=['PUT', 'PATCH'])
@company_admin_required
def update_workspace_config():
    """
    Workspace Configuration / Industry Template Builder endpoint.
    Safely changes industry template, toggles optional modules, customizes terminology,
    custom employee fields, approval policies, and payroll rules WITHOUT losing data.
    """
    company_id = get_current_company_id()
    company = db.session.get(Company, company_id)
    if not company:
        return jsonify({'error': 'Company not found.'}), 404

    data = request.get_json() or {}
    cfg = IndustryEngine.get_or_create_config(company)
    previous_industry = cfg.industry_key

    if 'industry_key' in data and data['industry_key']:
        new_key = IndustryEngine.normalize_industry_key(data['industry_key'])
        if new_key != previous_industry:
            cfg = IndustryEngine.switch_industry_safely(company, new_key)
            AuditService.log_event(
                action="INDUSTRY_TEMPLATE_CHANGED",
                actor=current_user,
                company_id=company_id,
                entity_type="company_industry_config",
                entity_id=cfg.id,
                details={'previous_industry': previous_industry, 'new_industry': new_key}
            )

    if 'enabled_modules' in data and isinstance(data['enabled_modules'], list):
        # Validate clean string slugs
        cfg.enabled_modules_json = [str(m).strip() for m in data['enabled_modules'] if str(m).strip()]
    if 'terminology' in data and isinstance(data['terminology'], dict):
        term = dict(cfg.terminology_json or {})
        term.update(data['terminology'])
        cfg.terminology_json = term
    if 'custom_fields' in data and isinstance(data['custom_fields'], list):
        cfg.custom_fields_json = data['custom_fields']
    if 'approval_rules' in data and isinstance(data['approval_rules'], dict):
        cfg.approval_rules_json = data['approval_rules']
    if 'payroll_policy' in data and isinstance(data['payroll_policy'], dict):
        cfg.payroll_policy_json = data['payroll_policy']
    if 'report_config' in data and isinstance(data['report_config'], dict):
        cfg.report_config_json = data['report_config']

    cfg.updated_at = datetime.now(timezone.utc)
    db.session.commit()

    AuditService.log_event(
        action="WORKSPACE_CONFIG_UPDATED",
        actor=current_user,
        company_id=company_id,
        entity_type="company_industry_config",
        entity_id=cfg.id,
        details={'updated_keys': list(data.keys()), 'industry_key': cfg.industry_key}
    )

    return jsonify({'message': 'Workspace configuration updated safely.', 'config': cfg.to_dict()}), 200


@industry_bp.route('/dashboard-metrics', methods=['GET'])
@auth_required
def get_industry_dashboard_metrics():
    """Returns real PostgreSQL industry-specific operational KPIs for the active workspace."""
    company_id = current_user.primary_company_id
    if not company_id:
        return jsonify({'metrics': {}}), 200
    company = db.session.get(Company, company_id)
    cfg = IndustryEngine.get_or_create_config(company)

    today = date.today()
    month_start = today.replace(day=1)

    total_employees = Employee.query.filter_by(company_id=company_id, is_archived=False).count()
    total_locations = CompanyLocation.query.filter_by(company_id=company_id, is_archived=False).count()
    total_teams = ProjectTeam.query.filter_by(company_id=company_id, status='active').count()
    total_skills = Skill.query.filter_by(company_id=company_id, is_active=True).count()
    open_work_items = WorkAssignment.query.filter(
        WorkAssignment.company_id == company_id,
        WorkAssignment.status != 'completed'
    ).count()
    completed_work_items = WorkAssignment.query.filter_by(company_id=company_id, status='completed').count()

    # Workload breakdown per team
    teams = ProjectTeam.query.filter_by(company_id=company_id, status='active').all()
    team_workload = []
    for t in teams:
        team_workload.append({
            'id': t.id,
            'name': t.name,
            'leader': t.team_leader.full_name if t.team_leader else 'Unassigned',
            'members': t.memberships.filter_by(is_active=True).count(),
            'open_tasks': t.assignments.filter(WorkAssignment.status != 'completed').count(),
            'completed_tasks': t.assignments.filter_by(status='completed').count(),
        })

    # Top skills distribution
    top_skills_rows = (
        db.session.query(Skill.name, Skill.category, func.count(EmployeeSkill.id).label('cnt'))
        .join(EmployeeSkill, Skill.id == EmployeeSkill.skill_id)
        .filter(Skill.company_id == company_id)
        .group_by(Skill.id, Skill.name, Skill.category)
        .order_by(func.count(EmployeeSkill.id).desc())
        .limit(8)
        .all()
    )
    top_skills = [{'name': r[0], 'category': r[1], 'count': int(r[2])} for r in top_skills_rows]

    # Attendance & Overtime metrics (real DB)
    present_today = AttendanceRecord.query.filter(
        AttendanceRecord.company_id == company_id,
        AttendanceRecord.work_date == today,
        AttendanceRecord.status.in_(['present', 'wfh', 'late'])
    ).count()
    monthly_overtime = db.session.query(func.coalesce(func.sum(AttendanceRecord.overtime_hours), 0)).filter(
        AttendanceRecord.company_id == company_id,
        AttendanceRecord.work_date >= month_start
    ).scalar() or 0
    pending_leaves = LeaveRequest.query.filter_by(company_id=company_id, status='pending').count()
    active_shifts = Shift.query.filter_by(company_id=company_id, is_active=True).count()
    expiring_certs = EmployeeCertification.query.filter(
        EmployeeCertification.company_id == company_id,
        EmployeeCertification.expiry_date != None,
        EmployeeCertification.expiry_date >= today
    ).count()

    # Location breakdown
    locs = CompanyLocation.query.filter_by(company_id=company_id, is_archived=False).all()
    location_breakdown = [l.to_dict() for l in locs]

    return jsonify({
        'industry_key': cfg.industry_key,
        'industry_label': cfg.industry_label,
        'metrics': {
            'total_employees': total_employees,
            'total_locations': total_locations,
            'total_teams': total_teams,
            'total_skills': total_skills,
            'open_work_items': open_work_items,
            'completed_work_items': completed_work_items,
            'present_today': present_today,
            'monthly_overtime_hours': float(monthly_overtime),
            'pending_leave_requests': pending_leaves,
            'active_shifts': active_shifts,
            'tracked_certifications': expiring_certs,
            'open_defects': DataDefect.query.filter(
                DataDefect.company_id == company_id,
                DataDefect.status != DefectStatus.RESOLVED.value
            ).count(),
        },
        'team_workload': team_workload,
        'top_skills': top_skills,
        'locations': location_breakdown,
    }), 200


# ── LOCATIONS / STORES / PLANTS / BRANCHES / PROJECT SITES CRUD ───────────
@industry_bp.route('/locations', methods=['GET'])
@auth_required
def list_locations():
    company_id = get_current_company_id()
    include_archived = request.args.get('include_archived', 'false').lower() == 'true'
    q = CompanyLocation.query.filter_by(company_id=company_id)
    if not include_archived:
        q = q.filter_by(is_archived=False)
    locs = q.order_by(CompanyLocation.name.asc()).all()
    return jsonify({'locations': [l.to_dict() for l in locs]}), 200


@industry_bp.route('/locations', methods=['POST'])
@permission_required('locations.manage')
def create_location():
    company_id = get_current_company_id()
    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    code = (data.get('code') or '').strip().upper()
    if not name or not code:
        return jsonify({'error': 'Location name and code are required.'}), 400

    if CompanyLocation.query.filter_by(company_id=company_id, code=code).first():
        return jsonify({'error': f"Location code '{code}' already exists."}), 409

    loc = CompanyLocation(
        company_id=company_id,
        name=name,
        code=code,
        location_type=(data.get('location_type') or 'office').strip(),
        city=(data.get('city') or '').strip() or None,
        state=(data.get('state') or '').strip() or None,
        address=(data.get('address') or '').strip() or None,
        capacity=int(data['capacity']) if data.get('capacity') else None,
        manager_employee_id=data.get('manager_employee_id') or None,
    )
    db.session.add(loc)
    db.session.commit()

    AuditService.log_event(
        action="LOCATION_CREATED",
        actor=current_user,
        company_id=company_id,
        entity_type="company_location",
        entity_id=loc.id,
        details={'name': loc.name, 'code': loc.code, 'type': loc.location_type}
    )
    return jsonify({'message': 'Location created successfully.', 'location': loc.to_dict()}), 201


@industry_bp.route('/locations/<int:loc_id>', methods=['PUT', 'PATCH'])
@permission_required('locations.manage')
def update_location(loc_id: int):
    company_id = get_current_company_id()
    loc = CompanyLocation.query.filter_by(id=loc_id, company_id=company_id).first()
    if not loc:
        return jsonify({'error': 'Location not found.'}), 404

    data = request.get_json() or {}
    for field in ('name', 'location_type', 'city', 'state', 'address'):
        if field in data:
            setattr(loc, field, (data[field] or '').strip() or None)
    if 'code' in data and data['code']:
        new_code = data['code'].strip().upper()
        dup = CompanyLocation.query.filter(
            CompanyLocation.company_id == company_id,
            CompanyLocation.code == new_code,
            CompanyLocation.id != loc.id
        ).first()
        if dup:
            return jsonify({'error': f"Location code '{new_code}' already exists."}), 409
        loc.code = new_code
    if 'capacity' in data:
        loc.capacity = int(data['capacity']) if data['capacity'] else None
    if 'is_active' in data:
        loc.is_active = bool(data['is_active'])

    db.session.commit()
    return jsonify({'message': 'Location updated.', 'location': loc.to_dict()}), 200


@industry_bp.route('/locations/<int:loc_id>', methods=['DELETE'])
@permission_required('locations.manage')
def archive_location(loc_id: int):
    company_id = get_current_company_id()
    loc = CompanyLocation.query.filter_by(id=loc_id, company_id=company_id).first()
    if not loc:
        return jsonify({'error': 'Location not found.'}), 404
    loc.is_archived = True
    loc.is_active = False
    db.session.commit()
    return jsonify({'message': 'Location archived safely.'}), 200

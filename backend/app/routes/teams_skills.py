from datetime import datetime, date, timezone
from decimal import Decimal
from flask import Blueprint, request, jsonify
from flask_login import current_user
from app.models.base import db
from app.models.employee import Employee
from app.models.department import Department
from app.models.industry import CompanyLocation
from app.models.workforce_ops import (
    Skill, EmployeeSkill, EmployeeCertification,
    ProjectTeam, TeamMembership, WorkAssignment
)
from app.services.audit_service import AuditService
from app.utils.decorators import auth_required, permission_required
from app.utils.tenant import get_current_company_id

teams_skills_bp = Blueprint('teams_skills', __name__, url_prefix='/api/workspace')


def _parse_date(val):
    if not val:
        return None
    if isinstance(val, date):
        return val
    return datetime.strptime(str(val)[:10], '%Y-%m-%d').date()


# ── SKILLS CATALOGUE ──────────────────────────────────────────────────────────
@teams_skills_bp.route('/skills', methods=['GET'])
@auth_required
def list_skills():
    company_id = get_current_company_id()
    category = request.args.get('category', '').strip()
    q = Skill.query.filter_by(company_id=company_id, is_active=True)
    if category:
        q = q.filter_by(category=category)
    skills = q.order_by(Skill.category.asc(), Skill.name.asc()).all()
    return jsonify({'skills': [s.to_dict() for s in skills]}), 200


@teams_skills_bp.route('/skills', methods=['POST'])
@permission_required('skills.manage')
def create_skill():
    company_id = get_current_company_id()
    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    if not name:
        return jsonify({'error': 'Skill name is required.'}), 400
    if Skill.query.filter(Skill.company_id == company_id, db.func.lower(Skill.name) == name.lower()).first():
        return jsonify({'error': f"Skill '{name}' already exists."}), 409

    sk = Skill(
        company_id=company_id,
        name=name,
        category=(data.get('category') or 'Technical').strip(),
        industry_key=(data.get('industry_key') or '').strip() or None,
        description=(data.get('description') or '').strip() or None,
    )
    db.session.add(sk)
    db.session.commit()
    return jsonify({'message': 'Skill added to catalogue.', 'skill': sk.to_dict()}), 201


@teams_skills_bp.route('/skills/<int:skill_id>', methods=['DELETE'])
@permission_required('skills.manage')
def delete_skill(skill_id: int):
    company_id = get_current_company_id()
    sk = Skill.query.filter_by(id=skill_id, company_id=company_id).first()
    if not sk:
        return jsonify({'error': 'Skill not found.'}), 404
    sk.is_active = False
    db.session.commit()
    return jsonify({'message': 'Skill archived.'}), 200


# ── EMPLOYEE SKILLS ───────────────────────────────────────────────────────────
@teams_skills_bp.route('/employee-skills', methods=['GET'])
@auth_required
def list_employee_skills():
    company_id = get_current_company_id()
    emp_id = request.args.get('employee_id', type=int)
    q = EmployeeSkill.query.filter_by(company_id=company_id)

    # Employee without skills.manage only views own or general roster
    if current_user.role == 'EMPLOYEE' and not current_user.has_permission('skills.manage'):
        own_emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
        if own_emp and emp_id and emp_id != own_emp.id:
            return jsonify({'error': 'Access denied to another employee skills.'}), 403
        if own_emp and not emp_id:
            emp_id = own_emp.id

    if emp_id:
        q = q.filter_by(employee_id=emp_id)
    rows = q.order_by(EmployeeSkill.proficiency_level.desc()).all()
    return jsonify({'employee_skills': [r.to_dict() for r in rows]}), 200


@teams_skills_bp.route('/employee-skills', methods=['POST'])
@permission_required('skills.manage')
def assign_employee_skill():
    company_id = get_current_company_id()
    data = request.get_json() or {}
    emp_id = data.get('employee_id')
    skill_id = data.get('skill_id')
    if not emp_id or not skill_id:
        return jsonify({'error': 'employee_id and skill_id are required.'}), 400

    emp = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    sk = Skill.query.filter_by(id=skill_id, company_id=company_id).first()
    if not emp or not sk:
        return jsonify({'error': 'Employee or Skill not found in your company.'}), 404

    prof = int(data.get('proficiency_level', 3))
    if prof < 1 or prof > 5:
        return jsonify({'error': 'Proficiency level must be between 1 and 5.'}), 400

    rec = EmployeeSkill.query.filter_by(employee_id=emp.id, skill_id=sk.id).first()
    if rec:
        rec.proficiency_level = prof
        rec.years_experience = Decimal(str(data.get('years_experience', rec.years_experience or 0)))
        rec.notes = (data.get('notes') or rec.notes)
    else:
        rec = EmployeeSkill(
            company_id=company_id,
            employee_id=emp.id,
            skill_id=sk.id,
            proficiency_level=prof,
            years_experience=Decimal(str(data.get('years_experience', 0))),
            notes=(data.get('notes') or '').strip() or None,
        )
        db.session.add(rec)

    if data.get('is_verified'):
        rec.is_verified = True
        rec.verified_by_id = current_user.id
        rec.verified_at = datetime.now(timezone.utc)

    db.session.commit()
    AuditService.log_event(
        action="EMPLOYEE_SKILL_UPDATED",
        actor=current_user,
        company_id=company_id,
        entity_type="employee",
        entity_id=emp.id,
        details={'skill': sk.name, 'proficiency_level': prof}
    )
    return jsonify({'message': 'Employee skill saved.', 'employee_skill': rec.to_dict()}), 201


@teams_skills_bp.route('/employee-skills/<int:rec_id>/verify', methods=['POST'])
@permission_required('skills.manage')
def verify_employee_skill(rec_id: int):
    company_id = get_current_company_id()
    rec = EmployeeSkill.query.filter_by(id=rec_id, company_id=company_id).first()
    if not rec:
        return jsonify({'error': 'Employee skill record not found.'}), 404
    rec.is_verified = True
    rec.verified_by_id = current_user.id
    rec.verified_at = datetime.now(timezone.utc)
    db.session.commit()
    return jsonify({'message': 'Skill verified.', 'employee_skill': rec.to_dict()}), 200


@teams_skills_bp.route('/employee-skills/<int:rec_id>', methods=['DELETE'])
@permission_required('skills.manage')
def remove_employee_skill(rec_id: int):
    company_id = get_current_company_id()
    rec = EmployeeSkill.query.filter_by(id=rec_id, company_id=company_id).first()
    if not rec:
        return jsonify({'error': 'Record not found.'}), 404
    db.session.delete(rec)
    db.session.commit()
    return jsonify({'message': 'Employee skill removed.'}), 200


# ── CERTIFICATIONS & TRAINING RECORDS ─────────────────────────────────────────
@teams_skills_bp.route('/certifications', methods=['GET'])
@auth_required
def list_certifications():
    company_id = get_current_company_id()
    emp_id = request.args.get('employee_id', type=int)
    q = EmployeeCertification.query.filter_by(company_id=company_id)

    if current_user.role == 'EMPLOYEE' and not current_user.has_permission('skills.manage'):
        own_emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
        if own_emp:
            emp_id = own_emp.id

    if emp_id:
        q = q.filter_by(employee_id=emp_id)
    certs = q.order_by(EmployeeCertification.created_at.desc()).all()
    return jsonify({'certifications': [c.to_dict() for c in certs]}), 200


@teams_skills_bp.route('/certifications', methods=['POST'])
@permission_required('skills.manage')
def create_certification():
    company_id = get_current_company_id()
    data = request.get_json() or {}
    emp_id = data.get('employee_id')
    title = (data.get('title') or '').strip()
    authority = (data.get('issuing_authority') or '').strip()
    if not emp_id or not title or not authority:
        return jsonify({'error': 'employee_id, title, and issuing_authority are required.'}), 400

    emp = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not emp:
        return jsonify({'error': 'Employee not found in your company.'}), 404

    cert = EmployeeCertification(
        company_id=company_id,
        employee_id=emp.id,
        title=title,
        issuing_authority=authority,
        credential_id=(data.get('credential_id') or '').strip() or None,
        category=(data.get('category') or 'Technical').strip(),
        issued_date=_parse_date(data.get('issued_date')),
        expiry_date=_parse_date(data.get('expiry_date')),
        verification_status='verified' if data.get('verified') else 'pending',
        verified_by_id=current_user.id if data.get('verified') else None,
    )
    db.session.add(cert)
    db.session.commit()
    AuditService.log_event(
        action="CERTIFICATION_ADDED",
        actor=current_user,
        company_id=company_id,
        entity_type="certification",
        entity_id=cert.id,
        details={'employee_id': emp.id, 'title': cert.title}
    )
    return jsonify({'message': 'Certification recorded.', 'certification': cert.to_dict()}), 201


@teams_skills_bp.route('/certifications/<int:cert_id>/verify', methods=['POST'])
@permission_required('skills.manage')
def verify_certification(cert_id: int):
    company_id = get_current_company_id()
    cert = EmployeeCertification.query.filter_by(id=cert_id, company_id=company_id).first()
    if not cert:
        return jsonify({'error': 'Certification not found.'}), 404
    cert.verification_status = 'verified'
    cert.verified_by_id = current_user.id
    db.session.commit()
    return jsonify({'message': 'Certification verified.', 'certification': cert.to_dict()}), 200


@teams_skills_bp.route('/certifications/<int:cert_id>', methods=['DELETE'])
@permission_required('skills.manage')
def delete_certification(cert_id: int):
    company_id = get_current_company_id()
    cert = EmployeeCertification.query.filter_by(id=cert_id, company_id=company_id).first()
    if not cert:
        return jsonify({'error': 'Certification not found.'}), 404
    db.session.delete(cert)
    db.session.commit()
    return jsonify({'message': 'Certification deleted.'}), 200


# ── PROJECT TEAMS / WORKFORCE TEAMS ───────────────────────────────────────────
@teams_skills_bp.route('/teams', methods=['GET'])
@auth_required
def list_teams():
    company_id = get_current_company_id()
    teams = ProjectTeam.query.filter_by(company_id=company_id).order_by(ProjectTeam.created_at.desc()).all()
    results = []
    for t in teams:
        td = t.to_dict()
        td['members'] = [m.to_dict() for m in t.memberships.filter_by(is_active=True).all()]
        results.append(td)
    return jsonify({'teams': results}), 200


@teams_skills_bp.route('/teams', methods=['POST'])
@permission_required('teams.manage')
def create_team():
    company_id = get_current_company_id()
    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    code = (data.get('code') or '').strip().upper()
    if not name or not code:
        return jsonify({'error': 'Team name and code are required.'}), 400

    if ProjectTeam.query.filter_by(company_id=company_id, code=code).first():
        return jsonify({'error': f"Team code '{code}' already exists."}), 409

    leader_id = data.get('team_leader_id')
    if leader_id:
        leader = Employee.query.filter_by(id=leader_id, company_id=company_id).first()
        if not leader:
            return jsonify({'error': 'Team leader not found in your company.'}), 404

    dept_id = data.get('department_id')
    if dept_id and not Department.query.filter_by(id=dept_id, company_id=company_id).first():
        return jsonify({'error': 'Department not found in your company.'}), 404

    loc_id = data.get('location_id')
    if loc_id and not CompanyLocation.query.filter_by(id=loc_id, company_id=company_id).first():
        return jsonify({'error': 'Location not found in your company.'}), 404

    team = ProjectTeam(
        company_id=company_id,
        name=name,
        code=code,
        team_type=(data.get('team_type') or 'project_team').strip(),
        department_id=dept_id or None,
        location_id=loc_id or None,
        team_leader_id=leader_id or None,
        description=(data.get('description') or '').strip() or None,
    )
    db.session.add(team)
    db.session.flush()

    if leader_id:
        db.session.add(TeamMembership(
            company_id=company_id,
            team_id=team.id,
            employee_id=leader_id,
            member_role='Team Leader',
            allocation_pct=100,
        ))

    db.session.commit()
    AuditService.log_event(
        action="PROJECT_TEAM_CREATED",
        actor=current_user,
        company_id=company_id,
        entity_type="project_team",
        entity_id=team.id,
        details={'team_name': team.name, 'code': team.code}
    )
    return jsonify({'message': 'Team created successfully.', 'team': team.to_dict()}), 201


@teams_skills_bp.route('/teams/<int:team_id>', methods=['PUT', 'PATCH'])
@permission_required('teams.manage')
def update_team(team_id: int):
    company_id = get_current_company_id()
    team = ProjectTeam.query.filter_by(id=team_id, company_id=company_id).first()
    if not team:
        return jsonify({'error': 'Team not found.'}), 404
    data = request.get_json() or {}
    if 'name' in data and data['name'].strip():
        team.name = data['name'].strip()
    if 'description' in data:
        team.description = (data['description'] or '').strip() or None
    if 'status' in data:
        team.status = data['status']
    if 'team_leader_id' in data:
        lid = data['team_leader_id'] or None
        if lid and not Employee.query.filter_by(id=lid, company_id=company_id).first():
            return jsonify({'error': 'Team leader not found in your company.'}), 404
        team.team_leader_id = lid
    db.session.commit()
    return jsonify({'message': 'Team updated.', 'team': team.to_dict()}), 200


@teams_skills_bp.route('/teams/<int:team_id>', methods=['DELETE'])
@permission_required('teams.manage')
def archive_team(team_id: int):
    company_id = get_current_company_id()
    team = ProjectTeam.query.filter_by(id=team_id, company_id=company_id).first()
    if not team:
        return jsonify({'error': 'Team not found.'}), 404
    team.status = 'archived'
    db.session.commit()
    return jsonify({'message': 'Team archived.'}), 200


@teams_skills_bp.route('/teams/<int:team_id>/members', methods=['POST'])
@permission_required('teams.manage')
def add_team_member(team_id: int):
    company_id = get_current_company_id()
    team = ProjectTeam.query.filter_by(id=team_id, company_id=company_id).first()
    if not team:
        return jsonify({'error': 'Team not found.'}), 404

    data = request.get_json() or {}
    emp_id = data.get('employee_id')
    emp = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not emp:
        return jsonify({'error': 'Employee not found in your company.'}), 404

    mem = TeamMembership.query.filter_by(team_id=team.id, employee_id=emp.id).first()
    if mem:
        mem.is_active = True
        mem.member_role = (data.get('member_role') or mem.member_role).strip()
        mem.allocation_pct = int(data.get('allocation_pct', mem.allocation_pct))
    else:
        mem = TeamMembership(
            company_id=company_id,
            team_id=team.id,
            employee_id=emp.id,
            member_role=(data.get('member_role') or 'Member').strip(),
            allocation_pct=int(data.get('allocation_pct', 100)),
        )
        db.session.add(mem)
    db.session.commit()
    return jsonify({'message': 'Member assigned to team.', 'membership': mem.to_dict()}), 201


@teams_skills_bp.route('/teams/<int:team_id>/members/<int:emp_id>', methods=['DELETE'])
@permission_required('teams.manage')
def remove_team_member(team_id: int, emp_id: int):
    company_id = get_current_company_id()
    mem = TeamMembership.query.filter_by(company_id=company_id, team_id=team_id, employee_id=emp_id).first()
    if not mem:
        return jsonify({'error': 'Team membership not found.'}), 404
    db.session.delete(mem)
    db.session.commit()
    return jsonify({'message': 'Member removed from team.'}), 200


# ── WORK ALLOCATION & WORKLOAD OVERVIEW ───────────────────────────────────────
@teams_skills_bp.route('/assignments', methods=['GET'])
@auth_required
def list_assignments():
    company_id = get_current_company_id()
    team_id = request.args.get('team_id', type=int)
    emp_id = request.args.get('employee_id', type=int)
    status = request.args.get('status', '').strip()

    q = WorkAssignment.query.filter_by(company_id=company_id)
    if current_user.role == 'EMPLOYEE' and not current_user.has_permission('teams.manage'):
        own_emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
        if own_emp:
            q = q.filter_by(employee_id=own_emp.id)
    if team_id:
        q = q.filter_by(team_id=team_id)
    if emp_id:
        q = q.filter_by(employee_id=emp_id)
    if status:
        q = q.filter_by(status=status)

    items = q.order_by(WorkAssignment.created_at.desc()).all()
    return jsonify({'assignments': [a.to_dict() for a in items]}), 200


@teams_skills_bp.route('/assignments', methods=['POST'])
@permission_required('teams.manage')
def create_assignment():
    company_id = get_current_company_id()
    data = request.get_json() or {}
    title = (data.get('title') or '').strip()
    emp_id = data.get('employee_id')
    if not title or not emp_id:
        return jsonify({'error': 'Assignment title and employee_id are required.'}), 400

    emp = Employee.query.filter_by(id=emp_id, company_id=company_id).first()
    if not emp:
        return jsonify({'error': 'Employee not found in your company.'}), 404

    team_id = data.get('team_id') or None
    if team_id and not ProjectTeam.query.filter_by(id=team_id, company_id=company_id).first():
        return jsonify({'error': 'Team not found in your company.'}), 404

    item = WorkAssignment(
        company_id=company_id,
        team_id=team_id,
        employee_id=emp.id,
        location_id=data.get('location_id') or emp.location_id,
        title=title,
        description=(data.get('description') or '').strip() or None,
        priority=(data.get('priority') or 'medium').strip(),
        status='assigned',
        due_date=_parse_date(data.get('due_date')),
        estimated_hours=Decimal(str(data.get('estimated_hours', 8))),
        assigned_by_id=current_user.id,
    )
    db.session.add(item)
    db.session.commit()
    AuditService.log_event(
        action="WORK_ASSIGNMENT_CREATED",
        actor=current_user,
        company_id=company_id,
        entity_type="work_assignment",
        entity_id=item.id,
        details={'title': item.title, 'employee_id': emp.id}
    )
    return jsonify({'message': 'Work responsibility assigned.', 'assignment': item.to_dict()}), 201


@teams_skills_bp.route('/assignments/<int:assign_id>', methods=['PUT', 'PATCH'])
@auth_required
def update_assignment(assign_id: int):
    company_id = get_current_company_id()
    item = WorkAssignment.query.filter_by(id=assign_id, company_id=company_id).first()
    if not item:
        return jsonify({'error': 'Assignment not found.'}), 404

    # Employees can update status of their own assigned item; managers can edit all fields
    own_emp = Employee.query.filter_by(company_id=company_id, user_id=current_user.id).first()
    is_manager = current_user.has_permission('teams.manage')
    if not is_manager and (not own_emp or own_emp.id != item.employee_id):
        return jsonify({'error': 'Permission denied.'}), 403

    data = request.get_json() or {}
    if 'status' in data:
        item.status = data['status']
    if is_manager:
        for fld in ('title', 'description', 'priority'):
            if fld in data:
                setattr(item, fld, (data[fld] or '').strip() or None)
        if 'due_date' in data:
            item.due_date = _parse_date(data['due_date'])
        if 'estimated_hours' in data:
            item.estimated_hours = Decimal(str(data['estimated_hours']))
    db.session.commit()
    return jsonify({'message': 'Assignment updated.', 'assignment': item.to_dict()}), 200


@teams_skills_bp.route('/assignments/<int:assign_id>', methods=['DELETE'])
@permission_required('teams.manage')
def delete_assignment(assign_id: int):
    company_id = get_current_company_id()
    item = WorkAssignment.query.filter_by(id=assign_id, company_id=company_id).first()
    if not item:
        return jsonify({'error': 'Assignment not found.'}), 404
    db.session.delete(item)
    db.session.commit()
    return jsonify({'message': 'Assignment deleted.'}), 200


@teams_skills_bp.route('/workload', methods=['GET'])
@auth_required
def get_workload_overview():
    """Real database-driven workload distribution across active employees and teams."""
    company_id = get_current_company_id()
    employees = Employee.query.filter_by(company_id=company_id, is_archived=False).all()
    workload = []
    for emp in employees:
        active_tasks = WorkAssignment.query.filter(
            WorkAssignment.company_id == company_id,
            WorkAssignment.employee_id == emp.id,
            WorkAssignment.status != 'completed'
        ).all()
        total_hours = sum((float(a.estimated_hours or 0) for a in active_tasks), 0.0)
        alloc_sum = sum((m.allocation_pct for m in TeamMembership.query.filter_by(employee_id=emp.id, is_active=True).all()), 0)
        workload.append({
            'employee_id': emp.id,
            'full_name': emp.full_name,
            'designation': emp.designation or 'Staff',
            'department_name': emp.department.name if emp.department else 'Unassigned',
            'active_tasks': len(active_tasks),
            'estimated_hours': round(total_hours, 1),
            'team_allocation_pct': alloc_sum,
            'load_status': 'overloaded' if (alloc_sum > 100 or total_hours > 45) else ('optimal' if active_tasks else 'available'),
        })
    return jsonify({'workload': workload}), 200

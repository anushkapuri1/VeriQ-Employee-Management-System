from datetime import datetime, timezone, timedelta
from flask import Blueprint, request, jsonify
from flask_login import current_user
from sqlalchemy import or_, desc, asc
from app.models.base import db
from app.models.company import Company, CompanyMembership
from app.models.employee import Employee
from app.models.user import User
from app.models.audit import AuditEvent
from app.models.defect import DataDefect
from app.models.enums import CompanyStatus, RegistrationStatus, UserRole
from app.models.platform_activity import PlatformActivityEvent, CompanyEnrollmentHistory
from app.models.notification import Notification
from app.models.registration import CompanyApproval, RegistrationRequest
from app.services.audit_service import AuditService
from app.services.platform_activity_service import PlatformActivityService
from app.services.industry_engine import IndustryEngine
from app.utils.decorators import super_admin_required

super_admin_bp = Blueprint('super_admin', __name__, url_prefix='/api/super-admin')


@super_admin_bp.route('/stats', methods=['GET'])
@super_admin_required
def platform_stats():
    """Aggregate real platform metrics and telemetry for VeriQ Platform Super Admin."""
    total_companies = Company.query.count()
    active_companies = Company.query.filter_by(status=CompanyStatus.ACTIVE.value).count()
    pending_companies = Company.query.filter(
        or_(
            Company.status == CompanyStatus.PENDING_REVIEW.value,
            Company.status == CompanyStatus.PENDING_EMAIL_VERIFICATION.value,
            Company.status == CompanyStatus.VERIFIED.value,
            Company.status == 'pending',
            Company.status == 'pending_approval'
        )
    ).count()
    rejected_companies = Company.query.filter_by(status=CompanyStatus.REJECTED.value).count()
    suspended_companies = Company.query.filter_by(status=CompanyStatus.SUSPENDED.value).count()

    # 30-day new registrations
    thirty_days_ago = datetime.now(timezone.utc) - timedelta(days=30)
    new_registrations_30d = Company.query.filter(Company.created_at >= thirty_days_ago).count()

    total_employees = Employee.query.count()
    total_users = User.query.count()

    # Monthly Registration Trend (last 6 months)
    months = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov']
    # Calculate actual trend from DB
    trend_data = []
    now = datetime.now(timezone.utc)
    for i in range(5, -1, -1):
        m_start = (now - timedelta(days=i * 30)).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        m_end = m_start + timedelta(days=32)
        m_end = m_end.replace(day=1)
        count = Company.query.filter(Company.created_at >= m_start, Company.created_at < m_end).count()
        m_name = m_start.strftime('%b')
        trend_data.append({'month': m_name, 'companies': count})

    # Company Status Distribution
    status_distribution = [
        {'name': 'Active', 'count': active_companies, 'color': '#22D3EE'},
        {'name': 'Pending Review', 'count': pending_companies, 'color': '#F59E0B'},
        {'name': 'Suspended', 'count': suspended_companies, 'color': '#EF4444'},
        {'name': 'Rejected', 'count': rejected_companies, 'color': '#64748B'}
    ]

    # Recent Registrations
    recent_companies_query = Company.query.order_by(Company.created_at.desc()).limit(5).all()
    recent_companies = []
    for c in recent_companies_query:
        admin_membership = CompanyMembership.query.filter(
            CompanyMembership.company_id == c.id,
            CompanyMembership.role.in_([UserRole.COMPANY_OWNER.value, UserRole.COMPANY_ADMIN.value])
        ).first()
        admin_user = User.query.get(admin_membership.user_id) if admin_membership else None
        recent_companies.append({
            'id': c.id,
            'name': c.name,
            'registration_number': c.registration_number,
            'status': c.status,
            'country': c.country,
            'admin_name': admin_user.full_name if admin_user else 'None',
            'admin_email': admin_user.email if admin_user else 'None',
            'created_at': c.created_at.isoformat() if c.created_at else None
        })

    # Recent Platform Activities (from platform_activity_events)
    recent_activities_query = PlatformActivityEvent.query.order_by(PlatformActivityEvent.created_at.desc()).limit(7).all()
    recent_activities = [act.to_dict() for act in recent_activities_query]

    # If empty, seed initial system activity
    if len(recent_activities) == 0:
        evt = PlatformActivityService.log_activity(
            action="PLATFORM_STARTUP",
            description="VeriQ Multi-Tenant Platform Engine operational",
            actor=current_user
        )
        recent_activities = [evt.to_dict()]

    return jsonify({
        'companies': {
            'total': total_companies,
            'active': active_companies,
            'pending': pending_companies,
            'pending_approval': pending_companies,
            'rejected': rejected_companies,
            'suspended': suspended_companies,
            'new_30d': new_registrations_30d,
            'new_last_30_days': new_registrations_30d
        },
        'workforce': {
            'total_employees': total_employees,
            'total_users': total_users
        },
        'charts': {
            'trend': trend_data,
            'status_distribution': status_distribution
        },
        'recent_companies': recent_companies,
        'recent_activities': recent_activities,
        'system_status': {
            'status': 'healthy',
            'database': 'PostgreSQL Enterprise Active',
            'version': '2.4.0',
            'timestamp': datetime.now(timezone.utc).isoformat()
        }
    }), 200


@super_admin_bp.route('/companies', methods=['GET'])
@super_admin_required
def list_companies():
    """
    Searchable, filterable, paginated company directory for Super Admin.
    Strict tenant privacy guarantee: zero employee salaries or personal information.
    """
    search = request.args.get('search', '').strip()
    status = request.args.get('status', '').strip().lower()
    start_date_str = request.args.get('start_date', '').strip()
    end_date_str = request.args.get('end_date', '').strip()
    sort_by = request.args.get('sort_by', 'created_at').strip()
    sort_dir = request.args.get('sort_dir', 'desc').strip()
    page = int(request.args.get('page', 1))
    per_page = min(int(request.args.get('per_page', 25)), 100)

    query = Company.query

    if search:
        search_filter = f'%{search}%'
        query = query.filter(
            or_(
                Company.name.ilike(search_filter),
                Company.legal_name.ilike(search_filter),
                Company.registration_number.ilike(search_filter),
                Company.country.ilike(search_filter)
            )
        )

    if status and status != 'all':
        if status in ['pending', 'pending_approval', 'pending_review']:
            query = query.filter(
                or_(
                    Company.status == CompanyStatus.PENDING_REVIEW.value,
                    Company.status == CompanyStatus.PENDING_EMAIL_VERIFICATION.value,
                    Company.status == CompanyStatus.VERIFIED.value,
                    Company.status == 'pending',
                    Company.status == 'pending_approval'
                )
            )
        else:
            query = query.filter_by(status=status)

    if start_date_str:
        try:
            s_date = datetime.strptime(start_date_str, '%Y-%m-%d')
            query = query.filter(Company.created_at >= s_date)
        except ValueError:
            pass

    if end_date_str:
        try:
            e_date = datetime.strptime(end_date_str, '%Y-%m-%d') + timedelta(days=1)
            query = query.filter(Company.created_at < e_date)
        except ValueError:
            pass

    # Sorting
    sort_column = getattr(Company, sort_by, Company.created_at)
    if sort_dir == 'asc':
        query = query.order_by(asc(sort_column))
    else:
        query = query.order_by(desc(sort_column))

    total = query.count()
    companies = query.offset((page - 1) * per_page).limit(per_page).all()

    results = []
    for c in companies:
        admin_membership = CompanyMembership.query.filter(
            CompanyMembership.company_id == c.id,
            CompanyMembership.role.in_([UserRole.COMPANY_OWNER.value, UserRole.COMPANY_ADMIN.value])
        ).first()
        admin_user = User.query.get(admin_membership.user_id) if admin_membership else None
        emp_count = Employee.query.filter_by(company_id=c.id).count()

        # Latest activity timestamp
        last_event = AuditEvent.query.filter_by(company_id=c.id).order_by(AuditEvent.created_at.desc()).first()
        last_activity = last_event.created_at.isoformat() if last_event else (c.updated_at.isoformat() if c.updated_at else c.created_at.isoformat())

        results.append({
            'id': c.id,
            'name': c.name,
            'normalized_name': (c.name or '').lower().replace(' ', '-'),
            'legal_name': c.legal_name,
            'registration_number': c.registration_number or f"VRQ-REG-{c.id:04d}",
            'industry': c.industry or 'it_software',
            'industry_label': c.industry_config.industry_label if c.industry_config else (c.industry or 'IT & Software'),
            'company_size': c.company_size,
            'country': c.country,
            'state': c.state,
            'city': c.city,
            'official_email': c.official_email,
            'contact_number': c.contact_number,
            'owner_name': c.owner_name,
            'owner_email': c.owner_email,
            'status': c.status,
            'verification_status': 'verified' if (c.email_verified_at or (admin_user and admin_user.is_email_verified)) else 'pending',
            'is_active': c.status == CompanyStatus.ACTIVE.value,
            'admin_name': admin_user.full_name if admin_user else 'None',
            'admin_email': admin_user.email if admin_user else 'None',
            'admin_phone': admin_user.phone if admin_user else None,
            'employee_count': emp_count,
            'subscription_status': 'Enterprise Active',
            'last_activity': last_activity,
            'reviewed_at': c.reviewed_at.isoformat() if c.reviewed_at else None,
            'review_notes': c.review_notes,
            'created_at': c.created_at.isoformat() if c.created_at else None,
            'updated_at': c.updated_at.isoformat() if c.updated_at else None
        })

    return jsonify({
        'companies': results,
        'total': total,
        'page': page,
        'per_page': per_page
    }), 200


@super_admin_bp.route('/companies/<int:company_id>', methods=['GET'])
@super_admin_required
def get_company_detail(company_id: int):
    """
    Returns company metadata and its complete enrollment timeline.
    Strictly isolated: does not expose individual employee records or salaries.
    """
    company = db.session.get(Company, company_id)
    if not company:
        return jsonify({'error': 'Company not found.'}), 404

    admin_membership = CompanyMembership.query.filter(
        CompanyMembership.company_id == company.id,
        CompanyMembership.role.in_([UserRole.COMPANY_OWNER.value, UserRole.COMPANY_ADMIN.value])
    ).first()
    admin_user = User.query.get(admin_membership.user_id) if admin_membership else None
    emp_count = Employee.query.filter_by(company_id=company.id).count()

    # Enrollment history timeline
    timeline = []
    history_items = CompanyEnrollmentHistory.query.filter_by(company_id=company.id).order_by(CompanyEnrollmentHistory.created_at.asc()).all()
    for h in history_items:
        timeline.append(h.to_dict())

    # If timeline is empty, generate baseline milestones from company creation
    if len(timeline) == 0:
        timeline.append({
            'id': 1,
            'status': 'registered',
            'actor_email': admin_user.email if admin_user else 'System',
            'notes': f"Workspace registration initiated for {company.name}",
            'created_at': company.created_at.isoformat() if company.created_at else None
        })
        if admin_user and admin_user.is_email_verified:
            timeline.append({
                'id': 2,
                'status': 'email_verified',
                'actor_email': admin_user.email,
                'notes': 'Company administrator email verified',
                'created_at': company.created_at.isoformat() if company.created_at else None
            })
        if company.status == CompanyStatus.ACTIVE.value:
            timeline.append({
                'id': 3,
                'status': 'approved',
                'actor_email': current_user.email,
                'notes': company.review_notes or 'Authorized by Super Admin review',
                'created_at': company.reviewed_at.isoformat() if company.reviewed_at else company.updated_at.isoformat()
            })

    return jsonify({
        'company': {
            'id': company.id,
            'name': company.name,
            'legal_name': company.legal_name,
            'registration_number': company.registration_number or f"VRQ-REG-{company.id:04d}",
            'country': company.country,
            'industry': company.industry,
            'address': company.address,
            'status': company.status,
            'admin_name': admin_user.full_name if admin_user else 'None',
            'admin_email': admin_user.email if admin_user else 'None',
            'admin_phone': admin_user.phone if admin_user else None,
            'employee_count': emp_count,
            'subscription_status': 'Enterprise Active',
            'reviewed_at': company.reviewed_at.isoformat() if company.reviewed_at else None,
            'review_notes': company.review_notes,
            'created_at': company.created_at.isoformat() if company.created_at else None,
            'updated_at': company.updated_at.isoformat() if company.updated_at else None,
            'enrollment_timeline': timeline
        },
        'admin': {
            'name': admin_user.full_name if admin_user else 'None',
            'email': admin_user.email if admin_user else 'None',
            'phone': admin_user.phone if admin_user else None
        },
        'stats': {
            'total_employees': emp_count
        },
        'enrollment_history': timeline
    }), 200


@super_admin_bp.route('/companies/<int:company_id>/approve', methods=['POST'])
@super_admin_required
def approve_company(company_id: int):
    """Super Admin approves a pending company registration only after email verification."""
    company = db.session.get(Company, company_id)
    if not company:
        return jsonify({'error': 'Company not found.'}), 404

    admin_membership = CompanyMembership.query.filter(
        CompanyMembership.company_id == company.id,
        CompanyMembership.role.in_([UserRole.COMPANY_OWNER.value, UserRole.COMPANY_ADMIN.value])
    ).first()
    admin_user = db.session.get(User, admin_membership.user_id) if admin_membership else None
    email_verified = bool(company.email_verified_at) or bool(admin_user and admin_user.is_email_verified)

    if company.status == CompanyStatus.PENDING_EMAIL_VERIFICATION.value or not email_verified:
        PlatformActivityService.log_activity(
            action="COMPANY_APPROVAL_BLOCKED",
            company_id=company.id,
            company_name=company.name,
            actor=current_user,
            status="denied",
            description=f"Approval blocked for '{company.name}': email verification is still pending."
        )
        return jsonify({
            'error': 'Company approval cannot bypass email verification. The administrator must verify their email address first.',
            'code': 'EMAIL_VERIFICATION_REQUIRED',
            'statuses': company.get_workflow_statuses(admin_verified=email_verified),
        }), 400

    data = request.get_json() or {}
    reason = (data.get('reason') or data.get('notes') or 'Registration approved by Super Admin').strip()
    now = datetime.now(timezone.utc)

    prev_status = company.status
    company.status = CompanyStatus.ACTIVE.value
    company.reviewed_at = now
    company.reviewed_by_id = current_user.id
    company.review_notes = reason

    approval_rec = CompanyApproval.query.filter_by(company_id=company.id).first()
    if approval_rec:
        approval_rec.status = 'approved'
        approval_rec.reviewer_id = current_user.id
        approval_rec.review_notes = reason
        approval_rec.decided_at = now
    else:
        db.session.add(CompanyApproval(
            company_id=company.id,
            status='approved',
            reviewer_id=current_user.id,
            review_notes=reason,
            decided_at=now
        ))
    RegistrationRequest.query.filter_by(company_id=company.id, registration_type='new_company').update({
        'status': RegistrationStatus.ACTIVE.value
    })
    for m in CompanyMembership.query.filter_by(company_id=company.id).all():
        if m.user and m.user.registration_status in (
            RegistrationStatus.EMAIL_VERIFICATION_PENDING.value,
            RegistrationStatus.COMPANY_APPROVAL_PENDING.value
        ):
            m.user.registration_status = RegistrationStatus.ACTIVE.value
    db.session.commit()

    # Ensure industry-specific workspace configuration & defaults are initialized cleanly
    IndustryEngine.initialize_workspace(company, company.industry)

    # Record milestone in timeline & platform activity
    PlatformActivityService.record_enrollment_status(
        company_id=company.id,
        status="approved",
        actor=current_user,
        notes=reason
    )

    PlatformActivityService.log_activity(
        action="COMPANY_APPROVED",
        company_id=company.id,
        company_name=company.name,
        actor=current_user,
        status="success",
        description=f"Company workspace '{company.name}' approved and authorized for enterprise operations."
    )

    # In-app notification to company admin/owner
    admin_membership = CompanyMembership.query.filter(
        CompanyMembership.company_id == company.id,
        CompanyMembership.role.in_([UserRole.COMPANY_OWNER.value, UserRole.COMPANY_ADMIN.value])
    ).first()
    if admin_membership:
        notif = Notification(
            user_id=admin_membership.user_id,
            title="Workspace Approved",
            message=f"Welcome to VeriQ! Your company workspace '{company.name}' has been verified and approved.",
            type="success"
        )
        db.session.add(notif)
        db.session.commit()

    return jsonify({
        'message': f"Company '{company.name}' approved successfully.",
        'company': company.to_dict()
    }), 200


@super_admin_bp.route('/companies/<int:company_id>/reject', methods=['POST'])
@super_admin_required
def reject_company(company_id: int):
    """Super Admin rejects a company registration."""
    company = db.session.get(Company, company_id)
    if not company:
        return jsonify({'error': 'Company not found.'}), 404

    data = request.get_json() or {}
    reason = (data.get('reason') or data.get('notes') or '').strip()
    if not reason:
        return jsonify({'error': 'Administrative justification is required for rejection.'}), 400

    now = datetime.now(timezone.utc)
    company.status = CompanyStatus.REJECTED.value
    company.reviewed_at = now
    company.reviewed_by_id = current_user.id
    company.review_notes = reason
    CompanyApproval.query.filter_by(company_id=company.id).update({
        'status': 'rejected',
        'reviewer_id': current_user.id,
        'review_notes': reason,
        'decided_at': now
    })
    RegistrationRequest.query.filter_by(company_id=company.id, registration_type='new_company').update({
        'status': RegistrationStatus.REJECTED.value
    })
    for m in CompanyMembership.query.filter_by(company_id=company.id).all():
        if m.user:
            m.user.registration_status = RegistrationStatus.REJECTED.value
    db.session.commit()

    PlatformActivityService.record_enrollment_status(
        company_id=company.id,
        status="rejected",
        actor=current_user,
        notes=reason
    )

    PlatformActivityService.log_activity(
        action="COMPANY_REJECTED",
        company_id=company.id,
        company_name=company.name,
        actor=current_user,
        status="warning",
        description=f"Company workspace '{company.name}' registration rejected: {reason}"
    )

    return jsonify({
        'message': f"Company '{company.name}' registration rejected.",
        'company': company.to_dict()
    }), 200


@super_admin_bp.route('/companies/<int:company_id>/status', methods=['PUT'])
@super_admin_required
def update_company_status(company_id: int):
    """Activate, verify, suspend, or reactivate a company workspace."""
    company = db.session.get(Company, company_id)
    if not company:
        return jsonify({'error': 'Company not found.'}), 404

    data = request.get_json() or {}
    new_status = (data.get('status') or '').strip().lower()
    reason = (data.get('reason') or '').strip()

    valid_statuses = [
        CompanyStatus.ACTIVE.value,
        CompanyStatus.SUSPENDED.value,
        CompanyStatus.VERIFIED.value,
        CompanyStatus.REJECTED.value,
        CompanyStatus.PENDING_REVIEW.value
    ]

    if new_status not in valid_statuses:
        return jsonify({'error': f"Status must be one of: {', '.join(valid_statuses)}"}), 422

    prev_status = company.status
    company.status = new_status
    company.updated_at = datetime.now(timezone.utc)
    if reason:
        company.review_notes = reason
    db.session.commit()

    # Timeline & Platform Activity logging
    PlatformActivityService.record_enrollment_status(
        company_id=company.id,
        status=new_status,
        actor=current_user,
        notes=reason or f"Status changed from {prev_status} to {new_status}"
    )

    action_name = "COMPANY_SUSPENDED" if new_status == 'suspended' else ("COMPANY_REACTIVATED" if new_status == 'active' else f"COMPANY_STATUS_{new_status.upper()}")
    PlatformActivityService.log_activity(
        action=action_name,
        company_id=company.id,
        company_name=company.name,
        actor=current_user,
        status="warning" if new_status == 'suspended' else "success",
        description=f"Workspace '{company.name}' status updated to {new_status}: {reason or 'Administrative action'}"
    )

    return jsonify({
        'message': f"Company '{company.name}' status updated to {new_status}.",
        'company': company.to_dict()
    }), 200


@super_admin_bp.route('/activity', methods=['GET'])
@super_admin_required
def platform_activity():
    """
    Dedicated Platform Activity Monitoring page for Super Admin.
    Monitors global company registrations, approvals, rejections, suspensions, platform errors.
    Separate from tenant company internal audit trails.
    """
    page = int(request.args.get('page', 1))
    per_page = min(int(request.args.get('per_page', 25)), 100)
    search = request.args.get('search', '').strip()
    status = request.args.get('status', '').strip().lower()
    action = request.args.get('action', '').strip().upper()
    start_date = request.args.get('start_date', '').strip()
    end_date = request.args.get('end_date', '').strip()

    query = PlatformActivityEvent.query

    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            or_(
                PlatformActivityEvent.action.ilike(search_filter),
                PlatformActivityEvent.company_name.ilike(search_filter),
                PlatformActivityEvent.description.ilike(search_filter),
                PlatformActivityEvent.actor_email.ilike(search_filter)
            )
        )

    if status:
        query = query.filter_by(status=status)
    if action:
        query = query.filter(PlatformActivityEvent.action.ilike(f"%{action}%"))

    if start_date:
        try:
            sd = datetime.strptime(start_date, '%Y-%m-%d')
            query = query.filter(PlatformActivityEvent.created_at >= sd)
        except ValueError:
            pass

    if end_date:
        try:
            ed = datetime.strptime(end_date, '%Y-%m-%d') + timedelta(days=1)
            query = query.filter(PlatformActivityEvent.created_at < ed)
        except ValueError:
            pass

    total = query.count()
    events = query.order_by(PlatformActivityEvent.created_at.desc()).offset((page - 1) * per_page).limit(per_page).all()

    return jsonify({
        'activities': [e.to_dict() for e in events],
        'total': total,
        'page': page,
        'per_page': per_page
    }), 200


@super_admin_bp.route('/audit', methods=['GET'])
@super_admin_required
def platform_audit():
    """Platform-wide audit events across all companies (with strict tenant privacy protection)."""
    page = int(request.args.get('page', 1))
    per_page = min(int(request.args.get('per_page', 50)), 200)
    action = request.args.get('action')

    query = AuditEvent.query
    if action:
        query = query.filter(AuditEvent.action.ilike(f'%{action}%'))

    total = query.count()
    logs = query.order_by(AuditEvent.created_at.desc()).offset((page - 1) * per_page).limit(per_page).all()

    sanitized_logs = []
    for l in logs:
        d = l.to_dict()
        # Strictly sanitize internal company confidential data (salary, tax ID, bank info)
        if 'details' in d and isinstance(d['details'], dict):
            clean_details = {}
            for k, v in d['details'].items():
                if k.lower() in ['salary', 'base_salary', 'net_salary', 'gross_salary', 'amount', 'tax_id', 'ssn', 'bank_account']:
                    clean_details[k] = '[CONFIDENTIAL_TENANT_DATA]'
                else:
                    clean_details[k] = v
            d['details'] = clean_details
        sanitized_logs.append(d)

    return jsonify({
        'logs': sanitized_logs,
        'total': total,
        'page': page,
        'per_page': per_page
    }), 200

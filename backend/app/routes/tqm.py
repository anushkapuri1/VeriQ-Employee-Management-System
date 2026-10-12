from datetime import datetime, timezone, date
from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from sqlalchemy import func
from app import db
from app.models.data_quality import DataQualityIssue, QualityTarget, ValidationEvent
from app.models.tqm import TqmInitiative, FishboneCause
from app.services.quality_service import calculate_quality_scores
from app.services.audit_service import log_event
from app.utils.auth_decorators import roles_required

tqm_bp = Blueprint('tqm', __name__)

DEFAULT_INITIATIVES = [
    {
        'title': 'Strict Client-Side Field Validation Masking',
        'problem_statement': 'Employees entered contact numbers with arbitrary formats (parentheses, spaces, missing digits), creating 82% of phone syntax defects.',
        'root_cause': 'Absence of client-side formatting masks and length constraints on the employee registration form.',
        'proposed_action': 'Implement strict 7-15 digit input masking with instant client-side RFC telecommunication feedback.',
        'responsible_person': 'Elena Rostova (Lead Auditor)',
        'target_date': date(2026, 4, 15),
        'status': 'Completed',
        'expected_outcome': 'Eliminate phone format errors prior to server payload submission.',
        'actual_outcome': 'Reduced telecommunication syntax defects to zero on new employee admissions.',
        'category': 'Prevention',
        'pdca_phase': 'Do'
    },
    {
        'title': 'Automated RFC-5322 Email Pattern Verification',
        'problem_statement': 'Legacy spreadsheets introduced typo-prone email addresses lacking valid domains or top-level extensions.',
        'root_cause': 'Legacy import parser accepted raw string values without regex verification.',
        'proposed_action': 'Deploy pre-commit RFC-5322 regex validation gate with unique domain verification across SQLite records.',
        'responsible_person': 'Dr. Marcus Vance (Systems Architect)',
        'target_date': date(2026, 6, 1),
        'status': 'Completed',
        'expected_outcome': 'Block non-standard and duplicate email entries at both frontend and backend layers.',
        'actual_outcome': 'Email validity score elevated to 100% across all newly registered staff.',
        'category': 'Quality Control',
        'pdca_phase': 'Check'
    },
    {
        'title': 'Real-Time Duplicate Identifier & Email Interceptor',
        'problem_statement': 'Duplicate employee identifiers and shared email addresses generated conflicting audit logs and skewed department statistics.',
        'root_cause': 'Concurrent employee creation sessions without pre-flight uniqueness checks.',
        'proposed_action': 'Add instant debounce uniqueness queries checking existing SQLite employee identifiers and email records.',
        'responsible_person': 'Amara Okonjo (People Ops)',
        'target_date': date(2026, 8, 20),
        'status': 'Completed',
        'expected_outcome': 'Immediate in-form warning if an identifier or email is already registered in SQLite.',
        'actual_outcome': '100% uniqueness preserved on employee identifiers and emails.',
        'category': 'Standardization',
        'pdca_phase': 'Act'
    },
    {
        'title': 'Legacy Contact Number Remediation Campaign',
        'problem_statement': 'Historical records in the database contain abbreviated 5-digit phone numbers from internal PBX systems.',
        'root_cause': 'Migration from internal PBX extension directory without converting to standard telephone format.',
        'proposed_action': 'Triage and update affected employee records directly in the Employee Directory to supply verified phone numbers.',
        'responsible_person': 'Mateo Hernandez (Support Ops)',
        'target_date': date(2026, 11, 30),
        'status': 'In Progress',
        'expected_outcome': 'Resolve all open Invalid Phone defects flagged in Data Quality Center.',
        'actual_outcome': 'Remediation underway; 3 of 5 legacy records updated and verified.',
        'category': 'Remediation',
        'pdca_phase': 'Plan'
    },
    {
        'title': 'Department Organizational Code Normalization Sweep',
        'problem_statement': 'Deactivated and unlinked department IDs cause consistency violations for archived employee records.',
        'root_cause': 'Department reorganizations without foreign key reassignment routines.',
        'proposed_action': 'Establish cascade reassignment protocol for decommissioned departments.',
        'responsible_person': 'David O\'Connor (Controller)',
        'target_date': date(2026, 12, 15),
        'status': 'Proposed',
        'expected_outcome': 'Maintain 100% department relational consistency across the SQLite database.',
        'actual_outcome': 'Awaiting executive approval for cross-department reallocation.',
        'category': 'Governance',
        'pdca_phase': 'Plan'
    }
]

DEFAULT_FISHBONE_CAUSES = [
    ('People', 'Fatigue during repetitive bulk workforce data entry'),
    ('People', 'Lack of formal workforce data governance training and style guide'),
    ('Process', 'Absence of mandatory pre-commit verification gates on legacy workflows'),
    ('Process', 'Undefined format standards for legacy spreadsheet imports'),
    ('Technology', 'Permissive column constraints in historical database tables'),
    ('Technology', 'No client-side real-time regex matching feedback in older portals'),
    ('Data Entry', 'Copy-pasting text from external resumes containing invisible characters'),
    ('Data Entry', 'Accidental whitespace and special characters in telephone and ID fields'),
    ('Policies', 'Unclear departmental ownership of transferred employee records'),
    ('Policies', 'Absence of periodic data quality audit SLAs and remediation thresholds'),
    ('Measurement', 'Quality metrics were not computed in real-time during data entry'),
    ('Measurement', 'Lack of automated Pareto 80/20 root cause tracking across departments')
]

def ensure_tqm_tables():
    """Ensure TQM tables exist in SQLite database."""
    db.create_all()

@tqm_bp.route('/overview', methods=['GET'])
@login_required
def quality_overview():
    """High-level quality improvement summary metrics backed by real database records."""
    ensure_tqm_tables()
    scores = calculate_quality_scores()

    open_defects = DataQualityIssue.query.filter(
        DataQualityIssue.status.in_(['Pending Review', 'Open'])
    ).count()
    reviewed_defects = DataQualityIssue.query.filter_by(status='Reviewed').count()
    resolved_defects = DataQualityIssue.query.filter_by(status='Resolved').count()
    total_defects = DataQualityIssue.query.count()

    val_total = ValidationEvent.query.count()
    val_passed = ValidationEvent.query.filter_by(result='pass').count()
    val_rate = round((val_passed / val_total) * 100, 1) if val_total > 0 else None

    initiatives_count = TqmInitiative.query.count()

    return jsonify({
        'overall_score': scores.get('overall', 0),
        'overall': scores.get('overall', 0),
        'completeness': scores.get('completeness', 0),
        'validity': scores.get('validity', 0),
        'uniqueness': scores.get('uniqueness', 0),
        'consistency': scores.get('consistency', 0),
        'total_records': scores.get('total_records', 0),
        'open_defects': open_defects,
        'reviewed_defects': reviewed_defects,
        'resolved_defects': resolved_defects,
        'total_defects': total_defects,
        'validation_pass_rate': val_rate,
        'validation_events_total': val_total,
        'active_initiatives': initiatives_count
    })

@tqm_bp.route('/pareto', methods=['GET'])
@login_required
def pareto_data():
    """Calculate Pareto 80/20 distribution from actual SQLite defect records."""
    ensure_tqm_tables()
    db_counts = db.session.query(
        DataQualityIssue.category,
        func.count(DataQualityIssue.id).label('frequency')
    ).group_by(DataQualityIssue.category)\
     .order_by(func.count(DataQualityIssue.id).desc()).all()

    total_defects = sum(row[1] for row in db_counts)

    if total_defects == 0:
        return jsonify({
            'pareto': [],
            'total_defects': 0,
            'vital_few_threshold': 80.0,
            'vital_few_categories': []
        })

    cumulative_sum = 0
    pareto_chart = []
    vital_few_categories = []

    for row in db_counts:
        cat_name = row[0]
        freq = row[1]
        pct = round((freq / total_defects) * 100, 1)
        cumulative_sum += freq
        cum_pct = round((cumulative_sum / total_defects) * 100, 1)

        is_vital = cum_pct <= 80.0 or (len(vital_few_categories) == 0 and cum_pct > 80.0)
        if is_vital:
            vital_few_categories.append(cat_name)

        pareto_chart.append({
            'category': cat_name,
            'count': freq,
            'percentage': pct,
            'cumulative_pct': cum_pct,
            'is_vital_few': is_vital
        })

    return jsonify({
        'pareto': pareto_chart,
        'total_defects': total_defects,
        'vital_few_threshold': 80.0,
        'vital_few_categories': vital_few_categories
    })

@tqm_bp.route('/pdca', methods=['GET'])
@login_required
def pdca_stages():
    """Structured PDCA Deming cycle linked to live SQLite quality status."""
    ensure_tqm_tables()
    scores = calculate_quality_scores()
    targets = QualityTarget.query.all()
    open_count = DataQualityIssue.query.filter(
        DataQualityIssue.status.in_(['Pending Review', 'Open'])
    ).count()
    resolved_count = DataQualityIssue.query.filter_by(status='Resolved').count()
    val_total = ValidationEvent.query.count()
    val_passed = ValidationEvent.query.filter_by(result='pass').count()
    pass_rate = round((val_passed / val_total) * 100, 1) if val_total > 0 else 0

    return jsonify({
        'stages': [
            {
                'id': 'plan',
                'number': '01',
                'stage': 'PLAN',
                'name': 'Establish Quality Baselines & Targets',
                'description': 'Define quality indicators (completeness, validity, uniqueness, consistency) and configure measurable organizational targets (≥90%).',
                'objective': 'Establish clear quality criteria and benchmark targets for all employee records.',
                'veri_q_implementation': f'{len(targets)} quality target thresholds configured in SQLite. Database schema enforces non-null, date, and decimal boundaries.',
                'related_metrics': [
                    {'label': 'Quality Targets', 'value': f'{len(targets)} Defined'},
                    {'label': 'Target Quality Score', 'value': '90.0%'},
                    {'label': 'Completeness Goal', 'value': '95.0%'}
                ],
                'next_actions': [
                    'Review department-specific target variance in Settings.',
                    'Calibrate validation rules against current corporate HR standards.'
                ],
                'status_indicator': 'Active & Configured',
                'color': '#B9A3FF',
                'accent': 'lavender'
            },
            {
                'id': 'do',
                'number': '02',
                'stage': 'DO',
                'name': 'Controlled Data Entry & Ingestion Gates',
                'description': 'Deploy standardized input forms with real-time feedback, telephone formatting constraints, and CSV sanitization.',
                'objective': 'Prevent invalid data from entering the workforce registry through client and server validation barriers.',
                'veri_q_implementation': f'Employee directory with live constraint feedback and CSV import parser equipped with sanitization against dangerous spreadsheet prefixes.',
                'related_metrics': [
                    {'label': 'Tracked Staff Records', 'value': str(scores.get('total_records', 0))},
                    {'label': 'Validation Gates', 'value': '6 Enforced'},
                    {'label': 'CSV Sanitizer', 'value': 'Active'}
                ],
                'next_actions': [
                    'Enforce mandatory double-check during bulk CSV imports.',
                    'Use Validation Lab dry-runs to inspect candidate records before ingestion.'
                ],
                'status_indicator': 'Operating in Real-Time',
                'color': '#58D6C5',
                'accent': 'teal'
            },
            {
                'id': 'check',
                'number': '03',
                'stage': 'CHECK',
                'name': 'Continuous Verification & Defect Audits',
                'description': 'Audit records across 4 dimensions, detect anomalies across 6 defect categories, and isolate the Vital Few via Pareto analysis.',
                'objective': 'Measure quality compliance and continuously audit SQLite records for defect detection.',
                'veri_q_implementation': f'Automatic 6-category defect scanner running on SQLite. Current score: {scores.get("overall", 0)}% with {open_count} open defects identified.',
                'related_metrics': [
                    {'label': 'Current Quality Score', 'value': f'{scores.get("overall", 0)}%'},
                    {'label': 'Open Defects', 'value': str(open_count)},
                    {'label': 'Validation Pass Rate', 'value': f'{pass_rate}%'}
                ],
                'next_actions': [
                    'Run full quality scan in Data Quality Center.',
                    'Triage Pareto vital few categories to maximize remediation impact.'
                ],
                'status_indicator': 'Auditing Database',
                'color': '#D7FF64',
                'accent': 'lime'
            },
            {
                'id': 'act',
                'number': '04',
                'stage': 'ACT',
                'name': 'Corrective Action & Process Standardization',
                'description': 'Remediate detected anomalies, lock down defect pathways, track continuous initiatives, and log changes immutably.',
                'objective': 'Standardize corrective processes and prevent recurring workforce data inaccuracies.',
                'veri_q_implementation': f'Direct-to-record remediation flow with auto-resolution upon employee updates. {resolved_count} defects verified and resolved.',
                'related_metrics': [
                    {'label': 'Resolved Defects', 'value': str(resolved_count)},
                    {'label': 'Audit Log Records', 'value': 'Immutable'},
                    {'label': 'Auto-Remediation', 'value': 'Enabled'}
                ],
                'next_actions': [
                    'Navigate to open defects to correct employee records.',
                    'Log corrective action in Continuous Improvement initiatives.'
                ],
                'status_indicator': 'Continuous Remediation',
                'color': '#FF735C',
                'accent': 'coral'
            }
        ]
    })

@tqm_bp.route('/fishbone', methods=['GET'])
@login_required
def get_fishbone():
    """Retrieve fishbone cause records categorized across 6 TQM data quality pillars."""
    ensure_tqm_tables()

    # Seed baseline causes if empty
    if FishboneCause.query.count() == 0:
        for cat, cause_text in DEFAULT_FISHBONE_CAUSES:
            db.session.add(FishboneCause(category=cat, cause=cause_text))
        db.session.commit()

    causes = FishboneCause.query.order_by(FishboneCause.created_at.asc()).all()

    # Group causes by category
    categories_list = ['People', 'Process', 'Technology', 'Data Entry', 'Policies', 'Measurement']
    categorized = {cat: [] for cat in categories_list}

    conclusion = None
    for c in causes:
        cat = c.category if c.category in categorized else 'Process'
        categorized[cat].append(c.to_dict())
        if c.root_cause_conclusion:
            conclusion = c.root_cause_conclusion

    # Fetch active defects for association dropdown
    active_defects = DataQualityIssue.query.filter(
        DataQualityIssue.status.in_(['Pending Review', 'Open', 'Reviewed'])
    ).all()

    return jsonify({
        'categories': categorized,
        'total_causes': len(causes),
        'conclusion': conclusion or 'Primary root cause: Lack of immediate inline constraint feedback during workforce data ingestion and legacy data migration.',
        'available_defects': [
            {
                'id': d.id,
                'category': d.category,
                'employee_name': d.employee.full_name if d.employee else None,
                'employee_id': d.employee.employee_id if d.employee else None,
            }
            for d in active_defects
        ]
    })

@tqm_bp.route('/fishbone', methods=['POST'])
@roles_required('admin', 'quality_manager')
def add_fishbone_cause():
    """Add a new suspected cause under a fishbone category, optionally tied to a defect."""
    ensure_tqm_tables()
    data = request.get_json() or {}
    category = (data.get('category') or '').strip()
    cause_text = (data.get('cause') or '').strip()
    defect_id = data.get('defect_id')

    if not category or not cause_text:
        return jsonify({'error': 'Category and cause description are required'}), 422

    valid_cats = ['People', 'Process', 'Technology', 'Data Entry', 'Policies', 'Measurement']
    if category not in valid_cats:
        return jsonify({'error': f'Category must be one of {valid_cats}'}), 422

    new_cause = FishboneCause(
        category=category,
        cause=cause_text,
        defect_id=int(defect_id) if defect_id else None
    )
    db.session.add(new_cause)

    user_email = current_user.email if hasattr(current_user, 'email') else 'system@veriq.local'
    log_event(
        user_email=user_email,
        action='CREATE',
        entity_type='FishboneCause',
        description=f"Recorded suspected causal factor under '{category}': {cause_text[:60]}"
    )
    db.session.commit()

    return jsonify({
        'cause': new_cause.to_dict(),
        'message': f"Added causal factor to '{category}'"
    }), 201

@tqm_bp.route('/fishbone/<int:cause_id>', methods=['DELETE'])
@roles_required('admin', 'quality_manager')
def delete_fishbone_cause(cause_id):
    """Remove a fishbone cause."""
    cause = db.session.get(FishboneCause, cause_id)
    if not cause:
        return jsonify({'error': 'Cause record not found'}), 404

    db.session.delete(cause)
    db.session.commit()
    return jsonify({'message': 'Causal factor removed successfully'})

@tqm_bp.route('/fishbone/conclusion', methods=['POST'])
@roles_required('admin', 'quality_manager')
def save_fishbone_conclusion():
    """Save or update the overall root cause conclusion."""
    ensure_tqm_tables()
    data = request.get_json() or {}
    conclusion_text = (data.get('conclusion') or '').strip()
    if not conclusion_text:
        return jsonify({'error': 'Conclusion text is required'}), 422

    # Update on latest cause or create marker
    first_cause = FishboneCause.query.first()
    if first_cause:
        first_cause.root_cause_conclusion = conclusion_text
    else:
        marker = FishboneCause(
            category='Process',
            cause='Baseline system analysis',
            root_cause_conclusion=conclusion_text
        )
        db.session.add(marker)

    user_email = current_user.email if hasattr(current_user, 'email') else 'system@veriq.local'
    log_event(
        user_email=user_email,
        action='UPDATE',
        entity_type='FishboneConclusion',
        description=f"Updated Root Cause Analysis conclusion: {conclusion_text[:60]}"
    )
    db.session.commit()

    return jsonify({
        'conclusion': conclusion_text,
        'message': 'Root cause conclusion saved'
    })

@tqm_bp.route('/initiatives', methods=['GET'])
@login_required
def list_initiatives():
    """List continuous improvement initiatives with optional status or phase filters."""
    ensure_tqm_tables()

    # Seed default initiatives if table is empty
    if TqmInitiative.query.count() == 0:
        for item in DEFAULT_INITIATIVES:
            db.session.add(TqmInitiative(**item))
        db.session.commit()

    status_filter = request.args.get('status', '').strip()
    phase_filter = request.args.get('phase', '').strip()

    query = TqmInitiative.query
    if status_filter:
        query = query.filter(TqmInitiative.status.ilike(status_filter))
    if phase_filter:
        query = query.filter(TqmInitiative.pdca_phase.ilike(phase_filter))

    initiatives = query.order_by(TqmInitiative.created_at.desc()).all()

    counts = {
        'all': TqmInitiative.query.count(),
        'proposed': TqmInitiative.query.filter(TqmInitiative.status.ilike('Proposed')).count(),
        'in_progress': TqmInitiative.query.filter(TqmInitiative.status.ilike('In Progress')).count(),
        'under_review': TqmInitiative.query.filter(TqmInitiative.status.ilike('Under Review')).count(),
        'completed': TqmInitiative.query.filter(TqmInitiative.status.ilike('Completed')).count(),
    }

    return jsonify({
        'initiatives': [i.to_dict() for i in initiatives],
        'counts': counts
    })

@tqm_bp.route('/initiatives', methods=['POST'])
@roles_required('admin', 'quality_manager')
def create_initiative():
    """Create a new continuous improvement initiative."""
    ensure_tqm_tables()
    data = request.get_json() or {}

    title = (data.get('title') or '').strip()
    problem = (data.get('problem_statement') or '').strip()
    proposed = (data.get('proposed_action') or '').strip()

    if not title or not problem or not proposed:
        return jsonify({'error': 'Title, problem statement, and proposed action are required'}), 422

    target_date = None
    if data.get('target_date'):
        try:
            target_date = date.fromisoformat(data['target_date'])
        except (ValueError, TypeError):
            return jsonify({'error': 'Invalid target date format (YYYY-MM-DD)'}), 422

    valid_statuses = ['Proposed', 'In Progress', 'Under Review', 'Completed']
    status = data.get('status', 'Proposed')
    if status not in valid_statuses:
        status = 'Proposed'

    init = TqmInitiative(
        title=title,
        problem_statement=problem,
        root_cause=(data.get('root_cause') or '').strip() or None,
        proposed_action=proposed,
        responsible_person=(data.get('responsible_person') or '').strip() or None,
        target_date=target_date,
        status=status,
        expected_outcome=(data.get('expected_outcome') or '').strip() or None,
        actual_outcome=(data.get('actual_outcome') or '').strip() or None,
        category=(data.get('category') or 'Data Accuracy').strip(),
        pdca_phase=(data.get('pdca_phase') or 'Plan').strip()
    )
    db.session.add(init)

    user_email = current_user.email if hasattr(current_user, 'email') else 'system@veriq.local'
    log_event(
        user_email=user_email,
        action='CREATE',
        entity_type='TqmInitiative',
        description=f"Created TQM Continuous Improvement initiative: {title}"
    )
    db.session.commit()

    return jsonify({
        'initiative': init.to_dict(),
        'message': f"Improvement initiative '{title}' registered successfully"
    }), 201

@tqm_bp.route('/initiatives/<int:init_id>', methods=['PUT'])
@roles_required('admin', 'quality_manager')
def update_initiative(init_id):
    """Update continuous improvement initiative details."""
    init = db.session.get(TqmInitiative, init_id)
    if not init:
        return jsonify({'error': 'Initiative not found'}), 404

    data = request.get_json() or {}

    if 'title' in data and data['title'].strip():
        init.title = data['title'].strip()
    if 'problem_statement' in data and data['problem_statement'].strip():
        init.problem_statement = data['problem_statement'].strip()
    if 'proposed_action' in data and data['proposed_action'].strip():
        init.proposed_action = data['proposed_action'].strip()
    if 'root_cause' in data:
        init.root_cause = (data['root_cause'] or '').strip() or None
    if 'responsible_person' in data:
        init.responsible_person = (data['responsible_person'] or '').strip() or None
    if 'status' in data:
        valid_statuses = ['Proposed', 'In Progress', 'Under Review', 'Completed']
        if data['status'] in valid_statuses:
            init.status = data['status']
    if 'target_date' in data:
        if data['target_date']:
            try:
                init.target_date = date.fromisoformat(data['target_date'])
            except (ValueError, TypeError):
                pass
        else:
            init.target_date = None
    if 'expected_outcome' in data:
        init.expected_outcome = (data['expected_outcome'] or '').strip() or None
    if 'actual_outcome' in data:
        init.actual_outcome = (data['actual_outcome'] or '').strip() or None
    if 'pdca_phase' in data and data['pdca_phase']:
        init.pdca_phase = data['pdca_phase'].strip()
    if 'category' in data and data['category']:
        init.category = data['category'].strip()

    init.updated_at = datetime.now(timezone.utc)

    user_email = current_user.email if hasattr(current_user, 'email') else 'system@veriq.local'
    log_event(
        user_email=user_email,
        action='UPDATE',
        entity_type='TqmInitiative',
        entity_id=str(init.id),
        description=f"Updated initiative #{init.id} ({init.title}) status to '{init.status}'"
    )
    db.session.commit()

    return jsonify({
        'initiative': init.to_dict(),
        'message': f"Initiative '{init.title}' updated successfully"
    })

@tqm_bp.route('/initiatives/<int:init_id>', methods=['DELETE'])
@roles_required('admin')
def delete_initiative(init_id):
    """Delete continuous improvement initiative."""
    init = db.session.get(TqmInitiative, init_id)
    if not init:
        return jsonify({'error': 'Initiative not found'}), 404

    title = init.title
    db.session.delete(init)

    user_email = current_user.email if hasattr(current_user, 'email') else 'system@veriq.local'
    log_event(
        user_email=user_email,
        action='DELETE',
        entity_type='TqmInitiative',
        entity_id=str(init_id),
        description=f"Deleted initiative #{init_id} ({title})"
    )
    db.session.commit()

    return jsonify({'message': f"Initiative '{title}' removed"})

@tqm_bp.route('/improvement', methods=['GET'])
@login_required
def improvement_data():
    """Backward-compatible endpoint providing targets, summary and initiatives."""
    ensure_tqm_tables()
    scores = calculate_quality_scores()
    open_count = DataQualityIssue.query.filter(
        DataQualityIssue.status.in_(['Pending Review', 'Open'])
    ).count()
    reviewed_count = DataQualityIssue.query.filter_by(status='Reviewed').count()
    resolved_count = DataQualityIssue.query.filter_by(status='Resolved').count()

    targets = QualityTarget.query.all()
    targets_map = {t.metric_name: float(t.target_value) for t in targets}
    if not targets_map:
        targets_map = {
            'Overall Quality Score': 90.0,
            'Completeness': 95.0,
            'Validity': 92.0,
            'Uniqueness': 99.0,
            'Consistency': 95.0
        }

    # Fetch initiatives from SQLite
    initiatives = TqmInitiative.query.order_by(TqmInitiative.created_at.desc()).all()
    if len(initiatives) == 0:
        for item in DEFAULT_INITIATIVES:
            db.session.add(TqmInitiative(**item))
        db.session.commit()
        initiatives = TqmInitiative.query.order_by(TqmInitiative.created_at.desc()).all()

    return jsonify({
        'open_issues': open_count,
        'reviewed_issues': reviewed_count,
        'resolved_issues': resolved_count,
        'current_scores': scores,
        'targets': targets_map,
        'improvements': [i.to_dict() for i in initiatives]
    })

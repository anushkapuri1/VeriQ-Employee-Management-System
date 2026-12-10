from datetime import datetime, timezone, date
from decimal import Decimal
from flask import Blueprint, request, jsonify
from flask_login import current_user
from app.models.base import db
from app.models.enums import PdcaPhase
from app.models.tqm import (
    PdcaCycle, FishboneAnalysis, FishboneCause, ParetoAnalysisSnapshot,
    ImprovementInitiative, ImprovementAction
)
from app.models.defect import DataDefect
from app.services.audit_service import AuditService
from app.utils.decorators import auth_required, hr_manager_required

tqm_bp = Blueprint('tqm', __name__, url_prefix='/api/tqm')

# =====================================================================
# A. PDCA CYCLES
# =====================================================================

@tqm_bp.route('/pdca', methods=['GET'])
@auth_required
def get_pdca_cycles():
    """Lists PDCA cycles for the company."""
    company_id = current_user.primary_company_id
    cycles = PdcaCycle.query.filter_by(company_id=company_id).order_by(PdcaCycle.id.desc()).all()
    cycle_list = [c.to_dict() for c in cycles]
    return jsonify({
        'cycles': cycle_list,
        'stages': cycle_list
    }), 200


@tqm_bp.route('/pdca', methods=['POST'])
@hr_manager_required
def create_pdca_cycle():
    """Creates a new PDCA cycle."""
    data = request.get_json() or {}
    company_id = current_user.primary_company_id

    title = (data.get('title') or '').strip()
    problem = (data.get('problem_statement') or '').strip()
    plan_details = (data.get('plan_details') or '').strip()
    baseline = data.get('baseline_metric', 0)
    target = data.get('target_metric', 100)
    start_date_str = data.get('start_date')
    due_date_str = data.get('due_date')

    if not title or not problem or not start_date_str or not due_date_str:
        return jsonify({'error': 'Title, problem statement, start date, and due date are required.'}), 400

    try:
        start_date = datetime.strptime(start_date_str, '%Y-%m-%d').date()
        due_date = datetime.strptime(due_date_str, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'error': 'Dates must be in YYYY-MM-DD format.'}), 400

    cycle = PdcaCycle(
        company_id=company_id,
        title=title,
        problem_statement=problem,
        plan_details=plan_details or None,
        baseline_metric=Decimal(str(baseline)),
        target_metric=Decimal(str(target)),
        current_metric=Decimal(str(baseline)),
        status=PdcaPhase.PLAN.value,
        owner_id=current_user.id,
        start_date=start_date,
        due_date=due_date
    )
    db.session.add(cycle)
    db.session.commit()

    AuditService.log_event(
        action="PDCA_CYCLE_CREATED",
        actor=current_user,
        company_id=company_id,
        entity_type="pdca_cycle",
        entity_id=cycle.id,
        details={'title': title}
    )

    return jsonify({'message': f"PDCA cycle '{title}' created.", 'cycle': cycle.to_dict()}), 201


@tqm_bp.route('/pdca/<int:cycle_id>', methods=['PUT', 'PATCH'])
@hr_manager_required
def update_pdca_cycle(cycle_id: int):
    """Updates a PDCA cycle phase, content, or metrics."""
    company_id = current_user.primary_company_id
    cycle = PdcaCycle.query.filter_by(id=cycle_id, company_id=company_id).first()
    if not cycle:
        return jsonify({'error': 'PDCA cycle not found.'}), 404

    data = request.get_json() or {}
    if 'title' in data: cycle.title = data['title']
    if 'problem_statement' in data: cycle.problem_statement = data['problem_statement']
    if 'plan_details' in data: cycle.plan_details = data['plan_details']
    if 'do_details' in data: cycle.do_details = data['do_details']
    if 'check_results' in data: cycle.check_results = data['check_results']
    if 'act_action' in data: cycle.act_action = data['act_action']
    if 'current_metric' in data: cycle.current_metric = Decimal(str(data['current_metric']))
    if 'target_metric' in data: cycle.target_metric = Decimal(str(data['target_metric']))
    if 'status' in data and data['status'] in [p.value for p in PdcaPhase]:
        cycle.status = data['status']

    cycle.updated_at = datetime.now(timezone.utc)
    db.session.commit()

    return jsonify({'message': 'PDCA cycle updated.', 'cycle': cycle.to_dict()}), 200


# =====================================================================
# B. FISHBONE ANALYSIS (ISHIKAWA 6Ms)
# =====================================================================

@tqm_bp.route('/fishbone', methods=['GET'])
@auth_required
def get_fishbone_analyses():
    """Lists company Fishbone cause-and-effect diagrams."""
    company_id = current_user.primary_company_id
    analyses = FishboneAnalysis.query.filter_by(company_id=company_id).order_by(FishboneAnalysis.id.desc()).all()
    if not analyses:
        analysis = FishboneAnalysis(
            company_id=company_id,
            title="Workforce Data Accuracy Fishbone (Ishikawa)",
            problem_statement="Root-cause investigation of data accuracy defects across 6 dimensions.",
            created_by_id=current_user.id
        )
        db.session.add(analysis)
        db.session.commit()
        analyses = [analysis]

    latest = analyses[0]
    total_causes = latest.causes.count()

    return jsonify({
        'analysis_id': latest.id,
        'title': latest.title,
        'problem_statement': latest.problem_statement,
        'conclusion': latest.problem_statement,
        'total_causes': total_causes,
        'categories': latest.grouped_causes,
        'grouped_causes': latest.grouped_causes,
        'analyses': [a.to_dict() for a in analyses],
        'diagrams': [a.to_dict() for a in analyses],
        'available_defects': [d.to_dict() for d in DataDefect.query.filter_by(company_id=company_id).limit(20).all()]
    }), 200


@tqm_bp.route('/fishbone', methods=['POST'])
@hr_manager_required
def create_fishbone_analysis():
    """Creates a new Fishbone analysis diagram."""
    data = request.get_json() or {}
    company_id = current_user.primary_company_id

    title = (data.get('title') or '').strip()
    problem = (data.get('problem_statement') or '').strip()

    if not title or not problem:
        return jsonify({'error': 'Title and problem statement are required.'}), 400

    analysis = FishboneAnalysis(
        company_id=company_id,
        title=title,
        problem_statement=problem,
        created_by_id=current_user.id
    )
    db.session.add(analysis)
    db.session.commit()

    return jsonify({'message': f"Fishbone analysis '{title}' created.", 'analysis': analysis.to_dict()}), 201


@tqm_bp.route('/fishbone/<int:analysis_id>/causes', methods=['POST'])
@hr_manager_required
def add_fishbone_cause(analysis_id: int):
    """Adds a root cause under one of the 6 categories: People, Process, Technology, Data Entry, Policies, Environment."""
    company_id = current_user.primary_company_id
    analysis = FishboneAnalysis.query.filter_by(id=analysis_id, company_id=company_id).first()
    if not analysis:
        # Fallback to the latest company analysis
        analysis = FishboneAnalysis.query.filter_by(company_id=company_id).order_by(FishboneAnalysis.id.desc()).first()
    if not analysis:
        analysis = FishboneAnalysis(
            company_id=company_id,
            title="Workforce Data Accuracy Fishbone (Ishikawa)",
            problem_statement="Root-cause investigation of data accuracy defects across 6 dimensions.",
            created_by_id=current_user.id
        )
        db.session.add(analysis)
        db.session.commit()

    data = request.get_json() or {}
    category = (data.get('category') or 'People').strip()
    description = (data.get('cause_description') or data.get('cause') or '').strip()
    sub_causes = data.get('sub_causes', [])

    valid_categories = ['People', 'Process', 'Technology', 'Data Entry', 'Policies', 'Environment']
    if category not in valid_categories:
        category = 'People'

    if not description:
        return jsonify({'error': 'Cause description cannot be empty.'}), 400

    cause = FishboneCause(
        fishbone_analysis_id=analysis.id,
        category=category,
        cause_description=description,
        sub_causes_json=sub_causes
    )
    db.session.add(cause)
    db.session.commit()

    return jsonify({'message': 'Cause added.', 'cause': cause.to_dict(), 'analysis': analysis.to_dict()}), 201


@tqm_bp.route('/fishbone/causes/<int:cause_id>', methods=['DELETE'])
@hr_manager_required
def delete_fishbone_cause(cause_id: int):
    """Deletes an identified cause from a fishbone diagram."""
    cause = FishboneCause.query.get(cause_id)
    if not cause or cause.analysis.company_id != current_user.primary_company_id:
        return jsonify({'error': 'Cause not found.'}), 404

    analysis = cause.analysis
    db.session.delete(cause)
    db.session.commit()

    return jsonify({'message': 'Cause deleted.', 'analysis': analysis.to_dict()}), 200


@tqm_bp.route('/fishbone/conclusion', methods=['POST', 'PUT'])
@hr_manager_required
def update_conclusion():
    """Updates the overarching root cause conclusion."""
    data = request.get_json() or {}
    text = (data.get('conclusion') or '').strip()
    company_id = current_user.primary_company_id
    latest = FishboneAnalysis.query.filter_by(company_id=company_id).order_by(FishboneAnalysis.id.desc()).first()
    if latest:
        latest.problem_statement = text
        db.session.commit()
    return jsonify({'message': 'Root cause conclusion saved.', 'conclusion': text}), 200


@tqm_bp.route('/overview', methods=['GET'])
@auth_required
def get_tqm_overview():
    """Returns company-level TQM telemetry overview."""
    company_id = current_user.primary_company_id
    total_defects = DataDefect.query.filter_by(company_id=company_id).count()
    active_pdca = PdcaCycle.query.filter_by(company_id=company_id).count()
    initiatives = ImprovementInitiative.query.filter_by(company_id=company_id).count()

    fishbone = FishboneAnalysis.query.filter_by(company_id=company_id).order_by(FishboneAnalysis.id.desc()).first()
    total_causes = fishbone.causes.count() if fishbone else 0

    summary_data = {
        'total_defects': total_defects,
        'active_pdca_cycles': active_pdca,
        'improvement_initiatives': initiatives,
        'fishbone_causes': total_causes,
    }

    return jsonify({
        'summary': summary_data,
        'overview': summary_data,
        'total_defects': total_defects,
        'active_pdca_cycles': active_pdca,
        'improvement_initiatives': initiatives,
        'fishbone_causes': total_causes,
    }), 200


# =====================================================================
# C. PARETO ANALYSIS (ACTUAL DEFECT DATA ONLY)
# =====================================================================

@tqm_bp.route('/pareto', methods=['GET'])
@auth_required
def get_pareto_analysis():
    """
    Computes Pareto distribution (80/20 rule) from ACTUAL PostgreSQL data defects.
    Calculates frequency, percentage contribution, and cumulative percentage.
    Never invents or fabricates defect counts!
    """
    company_id = current_user.primary_company_id
    
    # Query actual defects for company
    defects = DataDefect.query.filter_by(company_id=company_id).all()
    total_defects = len(defects)

    if total_defects == 0:
        return jsonify({
            'total_defects': 0,
            'categories': [],
            'pareto': [],
            'pareto_data': [],
            'vital_few_categories': [],
            'message': 'No defect data available yet for Pareto analysis. Run Data Validation to detect issues.'
        }), 200

    # Count by defect category
    counts = {}
    for d in defects:
        cat = d.defect_category or 'Uncategorized'
        counts[cat] = counts.get(cat, 0) + 1

    # Sort descending by count
    sorted_cats = sorted(counts.items(), key=lambda x: x[1], reverse=True)

    pareto_data = []
    cumulative_count = 0
    for cat_name, count in sorted_cats:
        cumulative_count += count
        pct = round((count / total_defects) * 100.0, 2)
        cum_pct = round((cumulative_count / total_defects) * 100.0, 2)
        pareto_data.append({
            'category': cat_name,
            'count': count,
            'percentage': pct,
            'cumulative_percentage': cum_pct,
            'is_vital_few': cum_pct <= 80.0 or (len(pareto_data) == 0 and pct > 0)
        })

    vital_few = [p['category'] for p in pareto_data if p['is_vital_few']]

    return jsonify({
        'total_defects': total_defects,
        'categories': pareto_data,
        'pareto': pareto_data,
        'pareto_data': pareto_data,
        'vital_few_categories': vital_few,
        'vital_few_threshold': 80.0
    }), 200


# =====================================================================
# D. CONTINUOUS IMPROVEMENT INITIATIVES
# =====================================================================

@tqm_bp.route('/initiatives', methods=['GET'])
@auth_required
def get_initiatives():
    """Lists company continuous improvement initiatives with filtering and counts."""
    company_id = current_user.primary_company_id
    status_filter = request.args.get('status', '').strip()
    search = request.args.get('search', '').strip()

    base_query = ImprovementInitiative.query.filter_by(company_id=company_id)
    query = base_query
    if status_filter:
        query = query.filter(ImprovementInitiative.status.ilike(f"%{status_filter}%"))
    if search:
        query = query.filter(
            db.or_(
                ImprovementInitiative.title.ilike(f"%{search}%"),
                ImprovementInitiative.description.ilike(f"%{search}%")
            )
        )

    initiatives = query.order_by(ImprovementInitiative.id.desc()).all()
    total = base_query.count()

    counts = {
        'all': total,
        'proposed': base_query.filter(ImprovementInitiative.status.ilike('%proposed%')).count(),
        'in_progress': base_query.filter(db.or_(ImprovementInitiative.status.ilike('%progress%'), ImprovementInitiative.status.ilike('%active%'))).count(),
        'under_review': base_query.filter(ImprovementInitiative.status.ilike('%review%')).count(),
        'completed': base_query.filter(ImprovementInitiative.status.ilike('%completed%')).count(),
    }

    return jsonify({
        'initiatives': [i.to_dict() for i in initiatives],
        'counts': counts,
        'total': total
    }), 200


@tqm_bp.route('/initiatives', methods=['POST'])
@hr_manager_required
def create_initiative():
    """Creates a new continuous improvement initiative."""
    data = request.get_json() or {}
    company_id = current_user.primary_company_id

    title = (data.get('title') or '').strip()
    desc = (data.get('description') or data.get('problem_statement') or data.get('proposed_action') or '').strip()
    baseline = (data.get('baseline_value') or data.get('root_cause') or 'Baseline Metric').strip()
    target = (data.get('target_value') or data.get('expected_outcome') or 'Target Metric').strip()
    current_val = (data.get('current_value') or data.get('actual_outcome') or baseline).strip()
    deadline_str = data.get('deadline') or data.get('target_date')
    status_val = (data.get('status') or 'Proposed').strip()

    if not title or not desc:
        return jsonify({'error': 'Title and description are required.'}), 400

    if deadline_str:
        try:
            deadline = datetime.strptime(deadline_str, '%Y-%m-%d').date()
        except ValueError:
            deadline = date.today()
    else:
        deadline = date.today()

    init = ImprovementInitiative(
        company_id=company_id,
        title=title,
        description=desc,
        baseline_value=baseline,
        target_value=target,
        current_value=current_val,
        deadline=deadline,
        status=status_val,
        owner_id=current_user.id
    )
    db.session.add(init)
    db.session.commit()

    AuditService.log_event(
        action="IMPROVEMENT_INITIATIVE_CREATED",
        actor=current_user,
        company_id=company_id,
        entity_type="improvement_initiative",
        entity_id=init.id,
        details={'title': title, 'status': status_val}
    )

    return jsonify({'message': f"Initiative '{title}' created.", 'initiative': init.to_dict()}), 201


@tqm_bp.route('/initiatives/<int:init_id>', methods=['PUT', 'PATCH'])
@hr_manager_required
def update_initiative(init_id: int):
    """Updates an improvement initiative details or status."""
    company_id = current_user.primary_company_id
    initiative = ImprovementInitiative.query.filter_by(id=init_id, company_id=company_id).first()
    if not initiative:
        return jsonify({'error': 'Initiative not found.'}), 404

    data = request.get_json() or {}
    if 'title' in data: initiative.title = (data['title'] or '').strip()
    if 'problem_statement' in data: initiative.description = (data['problem_statement'] or '').strip()
    if 'description' in data: initiative.description = (data['description'] or '').strip()
    if 'root_cause' in data: initiative.baseline_value = (data['root_cause'] or '').strip()
    if 'baseline_value' in data: initiative.baseline_value = (data['baseline_value'] or '').strip()
    if 'target_value' in data: initiative.target_value = (data['target_value'] or '').strip()
    if 'expected_outcome' in data: initiative.target_value = (data['expected_outcome'] or '').strip()
    if 'actual_outcome' in data: initiative.current_value = (data['actual_outcome'] or '').strip()
    if 'status' in data: initiative.status = (data['status'] or 'Proposed').strip()

    target_date = data.get('deadline') or data.get('target_date')
    if target_date:
        try:
            initiative.deadline = datetime.strptime(target_date, '%Y-%m-%d').date()
        except ValueError:
            pass

    db.session.commit()

    return jsonify({'message': f"Initiative '{initiative.title}' updated.", 'initiative': initiative.to_dict()}), 200


@tqm_bp.route('/initiatives/<int:init_id>', methods=['DELETE'])
@hr_manager_required
def delete_initiative(init_id: int):
    """Deletes an improvement initiative."""
    company_id = current_user.primary_company_id
    initiative = ImprovementInitiative.query.filter_by(id=init_id, company_id=company_id).first()
    if not initiative:
        return jsonify({'error': 'Initiative not found.'}), 404

    title = initiative.title
    db.session.delete(initiative)
    db.session.commit()

    AuditService.log_event(
        action="IMPROVEMENT_INITIATIVE_DELETED",
        actor=current_user,
        company_id=company_id,
        entity_type="improvement_initiative",
        entity_id=init_id,
        details={'title': title}
    )

    return jsonify({'message': f"Initiative '{title}' removed."}), 200


@tqm_bp.route('/initiatives/<int:init_id>/actions', methods=['POST'])
@hr_manager_required
def add_initiative_action(init_id: int):
    """Adds a planned action item to an improvement initiative."""
    company_id = current_user.primary_company_id
    initiative = ImprovementInitiative.query.filter_by(id=init_id, company_id=company_id).first()
    if not initiative:
        return jsonify({'error': 'Initiative not found.'}), 404

    data = request.get_json() or {}
    title = (data.get('title') or '').strip()
    desc = (data.get('description') or '').strip()
    due_date_str = data.get('due_date')

    if not title or not due_date_str:
        return jsonify({'error': 'Action title and due date are required.'}), 400

    try:
        due_date = datetime.strptime(due_date_str, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'error': 'Due date must be in YYYY-MM-DD format.'}), 400

    action = ImprovementAction(
        initiative_id=initiative.id,
        title=title,
        description=desc or None,
        assigned_to_id=current_user.id,
        status='pending',
        due_date=due_date
    )
    db.session.add(action)
    db.session.commit()

    return jsonify({'message': 'Action added.', 'action': action.to_dict(), 'initiative': initiative.to_dict()}), 201

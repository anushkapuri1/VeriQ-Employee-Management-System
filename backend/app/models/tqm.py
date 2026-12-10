from datetime import datetime, timezone
from decimal import Decimal
from app.models.base import db
from app.models.enums import PdcaPhase

class PdcaCycle(db.Model):
    __tablename__ = 'pdca_cycles'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    title = db.Column(db.String(200), nullable=False)
    problem_statement = db.Column(db.Text, nullable=False)
    
    plan_details = db.Column(db.Text, nullable=True)
    do_details = db.Column(db.Text, nullable=True)
    check_results = db.Column(db.Text, nullable=True)
    act_action = db.Column(db.Text, nullable=True)
    
    baseline_metric = db.Column(db.Numeric(5, 2), default=Decimal('0.00'), nullable=False)
    target_metric = db.Column(db.Numeric(5, 2), default=Decimal('0.00'), nullable=False)
    current_metric = db.Column(db.Numeric(5, 2), default=Decimal('0.00'), nullable=False)
    
    status = db.Column(db.String(50), nullable=False, default=PdcaPhase.PLAN.value, index=True)
    owner_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    start_date = db.Column(db.Date, nullable=False)
    due_date = db.Column(db.Date, nullable=False)
    
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    owner = db.relationship('User', foreign_keys=[owner_id])

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'title': self.title,
            'problem_statement': self.problem_statement,
            'plan_details': self.plan_details,
            'do_details': self.do_details,
            'check_results': self.check_results,
            'act_action': self.act_action,
            'baseline_metric': float(self.baseline_metric) if self.baseline_metric is not None else 0.0,
            'target_metric': float(self.target_metric) if self.target_metric is not None else 0.0,
            'current_metric': float(self.current_metric) if self.current_metric is not None else 0.0,
            'status': self.status,
            'owner_id': self.owner_id,
            'owner_name': self.owner.full_name if self.owner else None,
            'start_date': self.start_date.isoformat() if self.start_date else None,
            'due_date': self.due_date.isoformat() if self.due_date else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }


class FishboneAnalysis(db.Model):
    __tablename__ = 'fishbone_analyses'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    title = db.Column(db.String(200), nullable=False)
    problem_statement = db.Column(db.Text, nullable=False)
    created_by_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    creator = db.relationship('User', foreign_keys=[created_by_id])
    causes = db.relationship('FishboneCause', backref='analysis', lazy='dynamic', cascade='all, delete-orphan')

    @property
    def grouped_causes(self):
        grouped = {
            'People': [],
            'Process': [],
            'Technology': [],
            'Data Entry': [],
            'Policies': [],
            'Environment': []
        }
        for cause in self.causes:
            if cause.category in grouped:
                grouped[cause.category].append(cause.to_dict())
            else:
                grouped.setdefault(cause.category, []).append(cause.to_dict())
        return grouped

    def to_dict(self):
        gc = self.grouped_causes
        return {
            'id': self.id,
            'company_id': self.company_id,
            'title': self.title,
            'problem_statement': self.problem_statement,
            'created_by_id': self.created_by_id,
            'created_by_name': self.creator.full_name if self.creator else None,
            'grouped_causes': gc,
            'categories': gc,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }


class FishboneCause(db.Model):
    __tablename__ = 'fishbone_causes'

    id = db.Column(db.Integer, primary_key=True)
    fishbone_analysis_id = db.Column(db.Integer, db.ForeignKey('fishbone_analyses.id', ondelete='CASCADE'), nullable=False, index=True)
    category = db.Column(db.String(50), nullable=False, index=True)  # People, Process, Technology, Data Entry, Policies, Environment
    cause_description = db.Column(db.Text, nullable=False)
    sub_causes_json = db.Column(db.JSON, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'fishbone_analysis_id': self.fishbone_analysis_id,
            'category': self.category,
            'cause': self.cause_description,
            'cause_description': self.cause_description,
            'sub_causes': self.sub_causes_json or [],
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class ParetoAnalysisSnapshot(db.Model):
    __tablename__ = 'pareto_analysis_snapshots'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    date_range_start = db.Column(db.Date, nullable=False)
    date_range_end = db.Column(db.Date, nullable=False)
    snapshot_data_json = db.Column(db.JSON, nullable=False)
    generated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'date_range_start': self.date_range_start.isoformat() if self.date_range_start else None,
            'date_range_end': self.date_range_end.isoformat() if self.date_range_end else None,
            'snapshot_data': self.snapshot_data_json,
            'generated_at': self.generated_at.isoformat() if self.generated_at else None
        }


class ImprovementInitiative(db.Model):
    __tablename__ = 'improvement_initiatives'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id', ondelete='CASCADE'), nullable=False, index=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    baseline_value = db.Column(db.String(50), nullable=False)
    target_value = db.Column(db.String(50), nullable=False)
    current_value = db.Column(db.String(50), nullable=True)
    deadline = db.Column(db.Date, nullable=False)
    status = db.Column(db.String(50), nullable=False, default="planned", index=True)  # planned, active, completed, cancelled
    owner_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    owner = db.relationship('User', foreign_keys=[owner_id])
    actions = db.relationship('ImprovementAction', backref='initiative', lazy='dynamic', cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'company_id': self.company_id,
            'title': self.title,
            'description': self.description,
            'problem_statement': self.description,
            'proposed_action': self.description,
            'root_cause': self.baseline_value,
            'baseline_value': self.baseline_value,
            'target_value': self.target_value,
            'expected_outcome': self.target_value,
            'current_value': self.current_value,
            'actual_outcome': self.current_value,
            'deadline': self.deadline.isoformat() if self.deadline else None,
            'target_date': self.deadline.isoformat() if self.deadline else None,
            'status': self.status,
            'owner_id': self.owner_id,
            'owner_name': self.owner.full_name if self.owner else None,
            'responsible_person': self.owner.full_name if self.owner else 'Unassigned',
            'pdca_phase': 'Plan',
            'category': 'Data Accuracy',
            'action_count': self.actions.count() if hasattr(self, 'actions') else 0,
            'completed_action_count': self.actions.filter_by(status='completed').count() if hasattr(self, 'actions') else 0,
            'actions': [a.to_dict() for a in self.actions.all()] if hasattr(self, 'actions') else [],
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }


class ImprovementAction(db.Model):
    __tablename__ = 'improvement_actions'

    id = db.Column(db.Integer, primary_key=True)
    initiative_id = db.Column(db.Integer, db.ForeignKey('improvement_initiatives.id', ondelete='CASCADE'), nullable=False, index=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    assigned_to_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    status = db.Column(db.String(50), default="pending", nullable=False, index=True)  # pending, in_progress, completed
    due_date = db.Column(db.Date, nullable=False)
    completed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    assigned_to = db.relationship('User', foreign_keys=[assigned_to_id])

    def to_dict(self):
        return {
            'id': self.id,
            'initiative_id': self.initiative_id,
            'title': self.title,
            'description': self.description,
            'assigned_to_id': self.assigned_to_id,
            'assigned_to_name': self.assigned_to.full_name if self.assigned_to else None,
            'status': self.status,
            'due_date': self.due_date.isoformat() if self.due_date else None,
            'completed_at': self.completed_at.isoformat() if self.completed_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

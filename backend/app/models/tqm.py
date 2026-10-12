from datetime import datetime, timezone, date
from app import db

class TqmInitiative(db.Model):
    __tablename__ = 'tqm_initiatives'
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(150), nullable=False)
    problem_statement = db.Column(db.Text, nullable=False)
    root_cause = db.Column(db.Text)
    proposed_action = db.Column(db.Text, nullable=False)
    responsible_person = db.Column(db.String(100))
    target_date = db.Column(db.Date)
    status = db.Column(db.String(30), default='Proposed')  # Proposed, In Progress, Under Review, Completed
    expected_outcome = db.Column(db.Text)
    actual_outcome = db.Column(db.Text)
    category = db.Column(db.String(50), default='Data Accuracy')
    pdca_phase = db.Column(db.String(20), default='Plan')
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc),
                           onupdate=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'problem_statement': self.problem_statement,
            'root_cause': self.root_cause,
            'proposed_action': self.proposed_action,
            'responsible_person': self.responsible_person,
            'target_date': self.target_date.isoformat() if self.target_date else None,
            'status': self.status,
            'expected_outcome': self.expected_outcome,
            'actual_outcome': self.actual_outcome,
            'category': self.category,
            'pdca_phase': self.pdca_phase,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

class FishboneCause(db.Model):
    __tablename__ = 'fishbone_causes'
    id = db.Column(db.Integer, primary_key=True)
    category = db.Column(db.String(50), nullable=False)  # People, Process, Technology, Data Entry, Policies, Measurement
    cause = db.Column(db.Text, nullable=False)
    defect_id = db.Column(db.Integer, db.ForeignKey('data_quality_issues.id', ondelete='SET NULL'), nullable=True)
    root_cause_conclusion = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    defect = db.relationship('DataQualityIssue', backref='fishbone_causes', lazy='joined')

    def to_dict(self):
        return {
            'id': self.id,
            'category': self.category,
            'cause': self.cause,
            'defect_id': self.defect_id,
            'defect_category': self.defect.category if self.defect else None,
            'defect_employee': self.defect.employee.full_name if self.defect and self.defect.employee else None,
            'root_cause_conclusion': self.root_cause_conclusion,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

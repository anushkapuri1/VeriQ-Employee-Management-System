from app.routes.auth import auth_bp
from app.routes.employees import employees_bp
from app.routes.departments import departments_bp
from app.routes.corrections import corrections_bp
from app.routes.validation import validation_bp
from app.routes.defects import defects_bp
from app.routes.payroll import payroll_bp
from app.routes.tqm import tqm_bp
from app.routes.audit import audit_bp
from app.routes.reports import reports_bp
from app.routes.notifications import notifications_bp
from app.routes.company import company_bp
from app.routes.settings import settings_bp
from app.routes.super_admin import super_admin_bp
from app.routes.approvals import approvals_bp
from app.routes.industry import industry_bp
from app.routes.roles import roles_bp
from app.routes.teams_skills import teams_skills_bp
from app.routes.attendance import attendance_bp
from app.routes.geo import geo_bp


def register_blueprints(app):
    app.register_blueprint(auth_bp)
    app.register_blueprint(employees_bp)
    app.register_blueprint(departments_bp)
    app.register_blueprint(corrections_bp)
    app.register_blueprint(validation_bp)
    app.register_blueprint(defects_bp)
    app.register_blueprint(payroll_bp)
    app.register_blueprint(tqm_bp)
    app.register_blueprint(audit_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(notifications_bp)
    app.register_blueprint(company_bp)
    app.register_blueprint(settings_bp)
    app.register_blueprint(super_admin_bp)
    app.register_blueprint(approvals_bp)
    app.register_blueprint(industry_bp)
    app.register_blueprint(roles_bp)
    app.register_blueprint(teams_skills_bp)
    app.register_blueprint(attendance_bp)
    app.register_blueprint(geo_bp)

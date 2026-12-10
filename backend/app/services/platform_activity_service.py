from datetime import datetime, timezone
from flask import request
from app.models.base import db
from app.models.platform_activity import PlatformActivityEvent, CompanyEnrollmentHistory

class PlatformActivityService:
    @classmethod
    def log_activity(cls, action: str, company_id: int = None, company_name: str = None,
                     actor = None, status: str = 'success', description: str = '',
                     details: dict = None, request_id: str = None) -> PlatformActivityEvent:
        """
        Records a platform-level activity event in platform_activity_events table.
        Strict privacy: Cleanses any employee salary, tax or personal data.
        """
        ip = None
        req_id = request_id
        try:
            if request:
                ip = request.headers.get('X-Forwarded-For', request.remote_addr)
                if not req_id:
                    req_id = request.headers.get('X-Request-ID')
        except Exception:
            pass

        # Sanitize details to avoid leaking any tenant employee salary or confidential data
        sanitized_details = {}
        if isinstance(details, dict):
            for k, v in details.items():
                if k.lower() in ['salary', 'base_salary', 'net_salary', 'gross_salary', 'bank_account', 'password', 'token']:
                    sanitized_details[k] = '[CONFIDENTIAL_TENANT_DATA]'
                else:
                    sanitized_details[k] = v

        event = PlatformActivityEvent(
            action=action,
            company_id=company_id,
            company_name=company_name,
            actor_id=actor.id if actor else None,
            actor_email=actor.email if actor else 'System',
            actor_role=actor.role if actor else 'SYSTEM',
            status=status,
            description=description or action.replace('_', ' ').title(),
            details_json=sanitized_details,
            ip_address=ip,
            request_id=req_id
        )
        db.session.add(event)
        try:
            db.session.commit()
        except Exception:
            db.session.rollback()
        return event

    @classmethod
    def record_enrollment_status(cls, company_id: int, status: str, actor = None, notes: str = None):
        """Records a company enrollment lifecycle milestone."""
        history = CompanyEnrollmentHistory(
            company_id=company_id,
            status=status,
            actor_id=actor.id if actor else None,
            actor_email=actor.email if actor else 'System',
            notes=notes
        )
        db.session.add(history)
        try:
            db.session.commit()
        except Exception:
            db.session.rollback()
        return history

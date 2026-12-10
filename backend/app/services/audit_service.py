import os
import json
import logging
from datetime import datetime, timezone
from flask import request
from app.models.base import db
from app.models.audit import AuditEvent, AuditSystemHealthEvent
from app.models.enums import AuditOutcome, AuditHealthStatus

logger = logging.getLogger(__name__)

class AuditService:
    @staticmethod
    def _get_fallback_file_path() -> str:
        instance_dir = os.path.join(os.path.abspath(os.path.dirname(__file__)), '..', '..', 'instance')
        os.makedirs(instance_dir, exist_ok=True)
        return os.path.join(instance_dir, 'audit_fallback.jsonl')

    @classmethod
    def log_event(cls, action: str, actor=None, company_id=None, entity_type=None,
                  entity_id=None, outcome: str = AuditOutcome.SUCCESS.value,
                  error_category=None, details=None, commit=True):
        """
        Record an immutable audit event in PostgreSQL with JSONL fallback on failure.
        Sensitive values (passwords, OTPs, tokens) must never be passed in details.
        """
        actor_id = getattr(actor, 'id', None) if actor else None
        actor_role = getattr(actor, 'role', None) if actor else None
        
        # Auto-detect company from actor if not provided
        if not company_id and actor and hasattr(actor, 'primary_company_id'):
            company_id = actor.primary_company_id

        # Clean details of any sensitive keys
        clean_details = {}
        if isinstance(details, dict):
            for k, v in details.items():
                if any(s in k.lower() for s in ['password', 'token', 'otp', 'secret', 'hash']):
                    clean_details[k] = '[REDACTED]'
                else:
                    clean_details[k] = v
        elif details:
            clean_details = {'info': str(details)}

        req_id = None
        ip_addr = None
        try:
            if request:
                req_id = request.headers.get('X-Request-ID')
                ip_addr = request.remote_addr
        except Exception:
            pass

        now = datetime.now(timezone.utc)
        
        try:
            event = AuditEvent(
                company_id=company_id,
                actor_id=actor_id,
                actor_role=actor_role,
                action=action,
                entity_type=entity_type,
                entity_id=entity_id,
                outcome=outcome,
                error_category=error_category,
                request_id=req_id,
                ip_address=ip_addr,
                details_json=clean_details,
                created_at=now
            )
            db.session.add(event)
            if commit:
                db.session.commit()
            return event
        except Exception as ex:
            logger.error(f"Audit log database write failed: {str(ex)}")
            # Record fallback to local durable JSONL
            cls._write_fallback_log({
                'timestamp': now.isoformat(),
                'company_id': company_id,
                'actor_id': actor_id,
                'actor_role': actor_role,
                'action': action,
                'entity_type': entity_type,
                'entity_id': entity_id,
                'outcome': outcome,
                'error_category': error_category,
                'request_id': req_id,
                'ip_address': ip_addr,
                'details': clean_details,
                'db_error': str(ex)
            })
            return None

    @classmethod
    def _write_fallback_log(cls, payload: dict):
        try:
            filepath = cls._get_fallback_file_path()
            with open(filepath, 'a', encoding='utf-8') as f:
                f.write(json.dumps(payload) + '\n')
        except Exception as e:
            logger.critical(f"FATAL: Both DB and fallback JSONL logging failed: {e}")

    @classmethod
    def get_system_health(cls, company_id=None) -> dict:
        """Calculate live audit system health status and metric distribution."""
        try:
            base_q = AuditEvent.query
            if company_id:
                base_q = base_q.filter(
                    db.or_(AuditEvent.company_id == company_id, AuditEvent.company_id.is_(None))
                )

            total_events = base_q.count()
            success_count = base_q.filter_by(outcome='SUCCESS').count()
            failure_count = base_q.filter_by(outcome='FAILURE').count()
            rejected_count = base_q.filter_by(outcome='REJECTED').count()
            denied_count = base_q.filter_by(outcome='DENIED').count()

            non_success = failure_count + rejected_count + denied_count
            error_rate_pct = round((non_success / max(total_events, 1)) * 100, 1)

            last_event = base_q.order_by(AuditEvent.id.desc()).first()
            fallback_path = cls._get_fallback_file_path()
            fallback_count = 0
            if os.path.exists(fallback_path):
                with open(fallback_path, 'r', encoding='utf-8') as f:
                    fallback_count = sum(1 for _ in f)

            status = 'Healthy'
            if fallback_count > 0:
                status = 'Degraded'

            # Distribution of failure stages
            stage_breakdown = {
                'validation': base_q.filter(
                    db.or_(
                        AuditEvent.error_category.ilike('%validation%'),
                        AuditEvent.action.ilike('%BLOCKED%')
                    )
                ).count(),
                'database': base_q.filter(AuditEvent.error_category.ilike('%database%')).count(),
                'api': base_q.filter(AuditEvent.error_category.ilike('%api%')).count(),
                'authorization': base_q.filter(
                    db.or_(
                        AuditEvent.error_category.ilike('%auth%'),
                        AuditEvent.outcome == 'DENIED'
                    )
                ).count(),
                'frontend': base_q.filter(
                    db.or_(
                        AuditEvent.error_category.ilike('%front%'),
                        AuditEvent.error_category.ilike('%client%')
                    )
                ).count(),
            }

            return {
                'status': status,
                'database_logging': 'active',
                'total_events': total_events,
                'total_events_logged': total_events,
                'success_count': success_count,
                'failure_count': failure_count,
                'rejected_count': rejected_count,
                'denied_count': denied_count,
                'failed_events_recorded': failure_count,
                'error_rate_pct': error_rate_pct,
                'fallback_log_count': fallback_count,
                'fallback_queue_size': fallback_count,
                'stage_breakdown': stage_breakdown,
                'last_logged_event': last_event.created_at.isoformat() if last_event else None,
                'last_action': last_event.action if last_event else None
            }
        except Exception as e:
            return {
                'status': 'Failing',
                'database_logging': 'disconnected',
                'error': str(e),
                'fallback_queue_size': 0,
                'total_events': 0,
                'failure_count': 0,
                'rejected_count': 0,
                'denied_count': 0,
                'stage_breakdown': {}
            }

    @classmethod
    def replay_fallback_queue(cls) -> dict:
        """Replays all queued fallback JSONL events into PostgreSQL database."""
        filepath = cls._get_fallback_file_path()
        if not os.path.exists(filepath):
            return {'replayed': 0, 'remaining': 0}

        replayed = 0
        failed = []
        with open(filepath, 'r', encoding='utf-8') as f:
            lines = f.readlines()

        for line in lines:
            line = line.strip()
            if not line:
                continue
            try:
                data = json.loads(line)
                event = AuditEvent(
                    company_id=data.get('company_id'),
                    actor_id=data.get('actor_id'),
                    actor_role=data.get('actor_role'),
                    action=data.get('action'),
                    entity_type=data.get('entity_type'),
                    entity_id=data.get('entity_id'),
                    outcome=data.get('outcome', AuditOutcome.SUCCESS.value),
                    error_category=data.get('error_category'),
                    request_id=data.get('request_id'),
                    ip_address=data.get('ip_address'),
                    details_json=data.get('details'),
                    created_at=datetime.fromisoformat(data['timestamp']) if 'timestamp' in data else datetime.now(timezone.utc)
                )
                db.session.add(event)
                db.session.commit()
                replayed += 1
            except Exception:
                failed.append(line)

        if failed:
            with open(filepath, 'w', encoding='utf-8') as f:
                for item in failed:
                    f.write(item + '\n')
        else:
            try:
                os.remove(filepath)
            except Exception:
                pass

        return {'replayed': replayed, 'remaining': len(failed)}

from datetime import datetime, date, timedelta, timezone
from collections import defaultdict
from typing import Dict, Any, Optional
from sqlalchemy import func
from app import db
from app.models.audit_log import AuditLog
from app.models.data_quality import ValidationEvent, DataQualityIssue

DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

def get_company_daily_activity(company_id: Optional[int] = None, weeks: int = 6, today_date: Optional[date] = None) -> Dict[str, Any]:
    """
    Computes daily data activity counts and event breakdowns for a 6-week window
    consisting of exactly 42 calendar cells (6 rows x 7 columns, Sunday to Saturday).
    Strictly scoped to the authorized company workspace.
    """
    if today_date is None:
        today_date = datetime.now(timezone.utc).date()

    # Align to Sunday-Saturday columns
    # In Python: date.weekday(): Mon=0, Tue=1, Wed=2, Thu=3, Fri=4, Sat=5, Sun=6
    # Sunday is index 0 in our grid.
    days_since_sunday = (today_date.weekday() + 1) % 7
    current_week_sunday = today_date - timedelta(days=days_since_sunday)
    current_week_saturday = current_week_sunday + timedelta(days=6)
    start_sunday = current_week_sunday - timedelta(weeks=weeks - 1)
    end_saturday = current_week_saturday

    start_str = start_sunday.isoformat()
    end_str = end_saturday.isoformat()
    today_str = today_date.isoformat()

    # 1. Query AuditLog (Employee create, update, delete, csv imports)
    audit_q = db.session.query(
        func.date(AuditLog.timestamp).label('log_date'),
        AuditLog.action,
        func.count(AuditLog.id).label('cnt')
    ).filter(
        func.date(AuditLog.timestamp) >= start_str,
        func.date(AuditLog.timestamp) <= end_str
    )
    if company_id is not None:
        audit_q = audit_q.filter(AuditLog.company_id == company_id)
    audit_rows = audit_q.group_by(func.date(AuditLog.timestamp), AuditLog.action).all()

    audit_map = defaultdict(lambda: {'created': 0, 'updated': 0, 'deleted': 0, 'imported': 0, 'other': 0})
    for r_date, r_action, r_cnt in audit_rows:
        if not r_date:
            continue
        act = (r_action or '').upper().strip()
        if act in ('CREATE', 'CREATE_ADMIN'):
            audit_map[r_date]['created'] += r_cnt
        elif act == 'UPDATE':
            audit_map[r_date]['updated'] += r_cnt
        elif act == 'DELETE':
            audit_map[r_date]['deleted'] += r_cnt
        elif act == 'IMPORT':
            audit_map[r_date]['imported'] += r_cnt
        else:
            audit_map[r_date]['other'] += r_cnt

    # 2. Query ValidationEvent (Validation checks executed)
    val_q = db.session.query(
        func.date(ValidationEvent.timestamp).label('val_date'),
        func.count(ValidationEvent.id).label('cnt')
    ).filter(
        func.date(ValidationEvent.timestamp) >= start_str,
        func.date(ValidationEvent.timestamp) <= end_str
    )
    if company_id is not None:
        val_q = val_q.filter(ValidationEvent.company_id == company_id)
    val_rows = val_q.group_by(func.date(ValidationEvent.timestamp)).all()

    val_map = {r_date: r_cnt for r_date, r_cnt in val_rows if r_date}

    # 3. Query DataQualityIssue (Defects detected)
    defect_q = db.session.query(
        func.date(DataQualityIssue.created_at).label('defect_date'),
        func.count(DataQualityIssue.id).label('cnt')
    ).filter(
        func.date(DataQualityIssue.created_at) >= start_str,
        func.date(DataQualityIssue.created_at) <= end_str
    )
    if company_id is not None:
        defect_q = defect_q.filter(DataQualityIssue.company_id == company_id)
    defect_rows = defect_q.group_by(func.date(DataQualityIssue.created_at)).all()

    defect_map = {r_date: r_cnt for r_date, r_cnt in defect_rows if r_date}

    # 4. Generate all 42 calendar cells
    total_cells = weeks * 7
    days_list = []
    matrix = []
    current_row = []

    total_activities = 0
    active_days_count = 0
    max_daily_activity = 0
    most_active_date = None

    for i in range(total_cells):
        cell_date = start_sunday + timedelta(days=i)
        c_str = cell_date.isoformat()
        day_of_week = (cell_date.weekday() + 1) % 7  # 0=Sunday, 6=Saturday
        week_idx = i // 7

        a_data = audit_map.get(c_str, {'created': 0, 'updated': 0, 'deleted': 0, 'imported': 0, 'other': 0})
        created_c = a_data['created']
        updated_c = a_data['updated']
        deleted_c = a_data['deleted']
        imported_c = a_data['imported']
        validated_c = val_map.get(c_str, 0)
        defects_c = defect_map.get(c_str, 0)
        other_c = a_data['other']

        cell_count = created_c + updated_c + deleted_c + imported_c + validated_c + defects_c + other_c
        total_activities += cell_count

        if cell_count > 0:
            active_days_count += 1
            if cell_count > max_daily_activity:
                max_daily_activity = cell_count
                most_active_date = c_str

        is_today = (c_str == today_str)
        is_future = (cell_date > today_date)

        day_obj = {
            'date': c_str,
            'day': cell_date.day,
            'month': cell_date.month,
            'year': cell_date.year,
            'day_of_week': day_of_week,
            'weekday_initial': WEEKDAY_INITIALS[day_of_week],
            'day_name': DAY_NAMES[day_of_week],
            'week_index': week_idx,
            'count': cell_count,
            'is_today': is_today,
            'is_future': is_future,
            'breakdown': {
                'created': created_c,
                'updated': updated_c,
                'deleted': deleted_c,
                'imported': imported_c,
                'validated': validated_c,
                'defects': defects_c,
                'other': other_c,
            }
        }

        days_list.append(day_obj)
        current_row.append(day_obj)
        if len(current_row) == 7:
            matrix.append(current_row)
            current_row = []

    avg_activity = round(total_activities / total_cells, 2) if total_cells > 0 else 0.0

    return {
        'period': f'last_{weeks}_weeks',
        'weeks': weeks,
        'start_date': start_str,
        'end_date': end_str,
        'today': today_str,
        'total_cells': total_cells,
        'total_activities': total_activities,
        'company_id': company_id,
        'days': days_list,
        'matrix': matrix,
        'summary': {
            'total_activities': total_activities,
            'active_days': active_days_count,
            'zero_days': total_cells - active_days_count,
            'max_daily_activity': max_daily_activity,
            'most_active_date': most_active_date,
            'average_daily_activity': avg_activity,
        }
    }

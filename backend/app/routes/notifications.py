from flask import Blueprint, jsonify
from flask_login import current_user
from app.models.base import db
from app.models.notification import Notification
from app.utils.decorators import auth_required

notifications_bp = Blueprint('notifications', __name__, url_prefix='/api/notifications')

@notifications_bp.route('', methods=['GET'])
@auth_required
def get_notifications():
    """Lists current user notifications."""
    notifications = Notification.query.filter_by(user_id=current_user.id).order_by(Notification.id.desc()).limit(50).all()
    unread_count = Notification.query.filter_by(user_id=current_user.id, is_read=False).count()
    return jsonify({
        'notifications': [n.to_dict() for n in notifications],
        'unread_count': unread_count
    }), 200

@notifications_bp.route('/<int:notif_id>/read', methods=['POST'])
@auth_required
def mark_read(notif_id: int):
    """Marks a single notification as read."""
    notif = Notification.query.filter_by(id=notif_id, user_id=current_user.id).first()
    if not notif:
        return jsonify({'error': 'Notification not found.'}), 404

    notif.is_read = True
    db.session.commit()
    return jsonify({'message': 'Marked as read.', 'notification': notif.to_dict()}), 200

@notifications_bp.route('/read-all', methods=['POST'])
@auth_required
def mark_all_read():
    """Marks all user notifications as read."""
    Notification.query.filter_by(user_id=current_user.id, is_read=False).update({'is_read': True})
    db.session.commit()
    return jsonify({'message': 'All notifications marked as read.'}), 200

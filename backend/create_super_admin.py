import os
import sys
import argparse
import re

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app import create_app, db
from app.models.user import User
from app.models.enums import UserRole
from app.services.audit_service import AuditService
from datetime import datetime, timezone

def validate_password(password):
    if len(password) < 8:
        return False, "Password must be at least 8 characters long"
    if not re.search(r'[A-Z]', password):
        return False, "Password must contain at least one uppercase letter"
    if not re.search(r'[a-z]', password):
        return False, "Password must contain at least one lowercase letter"
    if not re.search(r'[0-9]', password):
        return False, "Password must contain at least one digit"
    if not re.search(r'[^A-Za-z0-9]', password):
        return False, "Password must contain at least one special character"
    return True, ""

def main():
    parser = argparse.ArgumentParser(description="Provision or promote a Platform Super Admin for VeriQ.")
    parser.add_argument('--email', default=os.environ.get('SUPER_ADMIN_EMAIL', 'superadmin@veriq.io'), help="Super admin email address")
    parser.add_argument('--name', default="Platform Super Admin", help="Full name")
    parser.add_argument('--password', default=os.environ.get('SUPER_ADMIN_PASSWORD'), help="Strong password (or set SUPER_ADMIN_PASSWORD env var)")

    args = parser.parse_args()
    if not args.password:
        print("Error: Provide --password or set SUPER_ADMIN_PASSWORD in environment.")
        sys.exit(1)
    email = args.email.strip().lower()

    if not re.match(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$', email):
        print(f"Error: Invalid email format: {email}")
        sys.exit(1)

    is_valid, err_msg = validate_password(args.password)
    if not is_valid:
        print(f"Error: {err_msg}")
        sys.exit(1)

    app = create_app(os.environ.get('FLASK_ENV', 'development'))
    with app.app_context():
        user = User.query.filter_by(email=email).first()
        if user:
            user.role = UserRole.SUPER_ADMIN.value
            user.set_password(args.password)
            user.is_active = True
            user.is_email_verified = True
            user.registration_status = 'active'
            action = "PROMOTED"
            print(f"User {email} successfully PROMOTED to Platform Super Admin.")
        else:
            user = User(
                email=email,
                full_name=args.name,
                role=UserRole.SUPER_ADMIN.value,
                is_active=True,
                is_email_verified=True,
                registration_status='active',
            )
            user.set_password(args.password)
            db.session.add(user)
            action = "CREATED"
            print(f"Platform Super Admin {email} successfully CREATED.")

        db.session.commit()

        # Log to audit trail
        AuditService.log_event(
            action='SUPER_ADMIN_PROVISIONED',
            actor=user,
            entity_type='User',
            entity_id=user.id,
            details={'email': email, 'action': action}
        )
        print(f"Super admin account ready: Email='{email}', Role='{user.role}'")

if __name__ == '__main__':
    main()

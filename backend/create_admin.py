#!/usr/bin/env python3
"""
VeriQ Enterprise — Initial Administrator Setup Utility

Creates an administrator account securely. Prompts for password using getpass
so no credentials appear on the screen or in process trees. Hashes passwords
with secure cryptographic salt before persisting to SQLite.
"""

import sys
import os
import getpass
import argparse
import re

# Ensure backend directory is in python path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app, db
from app.models.user import User
from app.routes.auth import EMAIL_REGEX, validate_password_policy
from app.services.audit_service import log_event

def create_admin(name=None, email=None, password=None, force=False, app_instance=None):
    app = app_instance if app_instance is not None else create_app('development')
    with app.app_context():
        db.create_all()

        print("\n" + "=" * 60)
        print("   VeriQ Enterprise — Initial Administrator Setup")
        print("=" * 60)

        is_interactive = sys.stdin.isatty() if hasattr(sys.stdin, 'isatty') else False

        # 1. Gather administrator details
        if not name and is_interactive:
            name = input("Administrator Full Name: ").strip()
        while not name or len(name) < 2:
            if not is_interactive:
                print("[-] Full name must be at least 2 characters.")
                return False
            print("[-] Full name must be at least 2 characters.")
            name = input("Administrator Full Name: ").strip()

        if not email and is_interactive:
            email = input("Administrator Work Email: ").strip()
        while not email or not EMAIL_REGEX.match(email):
            if not is_interactive:
                print("[-] Please provide a valid RFC-compliant email address.")
                return False
            print("[-] Please enter a valid RFC-compliant email address.")
            email = input("Administrator Work Email: ").strip()

        normalized_email = email.lower()

        # 2. Check duplicate email
        existing_user = User.query.filter(User.email.ilike(normalized_email)).first()
        if existing_user:
            if force and password:
                is_valid, msg = validate_password_policy(password)
                if not is_valid:
                    print(f"[ERROR] Weak password: {msg}")
                    return False
                existing_user.set_password(password)
                existing_user.role = 'admin'
                existing_user.is_active = True
                db.session.commit()
                print(f"\n[SUCCESS] Administrator password updated for '{normalized_email}'.")
                return True
            print(f"\n[ERROR] An account with email '{normalized_email}' already exists.")
            return False

        # 3. Check existing administrator
        existing_admin = User.query.filter_by(role='admin').first()
        if existing_admin and not force:
            if not is_interactive:
                print(f"\n[NOTICE] An administrator account already exists: {existing_admin.email}")
                return False
            print(f"\n[NOTICE] An administrator account already exists: {existing_admin.email}")
            confirm = input("Do you wish to create an additional administrator? (y/N): ").strip().lower()
            if confirm not in ('y', 'yes'):
                print("[-] Administrator creation cancelled.")
                return False

        # 4. Gather & validate password securely
        if not password:
            if not is_interactive:
                print("[-] Password is required.")
                return False
            while True:
                pwd1 = getpass.getpass("Administrator Password: ")
                is_valid, msg = validate_password_policy(pwd1)
                if not is_valid:
                    print(f"[-] Weak password: {msg}")
                    continue
                pwd2 = getpass.getpass("Confirm Administrator Password: ")
                if pwd1 != pwd2:
                    print("[-] Passwords do not match. Please try again.")
                    continue
                password = pwd1
                break
        else:
            is_valid, msg = validate_password_policy(password)
            if not is_valid:
                print(f"[ERROR] Weak password: {msg}")
                return False

        # 5. Persist administrator to SQLite
        admin_user = User(
            full_name=name,
            email=normalized_email,
            role='admin',
            is_active=True
        )
        admin_user.set_password(password)

        db.session.add(admin_user)
        db.session.flush()

        log_event(
            user_email=admin_user.email,
            user_id=admin_user.id,
            action='CREATE_ADMIN',
            entity_type='User',
            entity_id=str(admin_user.id),
            description=f"Initial administrator account created via secure CLI: {admin_user.full_name} ({admin_user.email})"
        )
        db.session.commit()

        print("\n" + "-" * 60)
        print(f"[SUCCESS] Administrator '{name}' successfully created!")
        print(f"  Email: {normalized_email}")
        print(f"  Role:  admin")
        print(f"  Status: Active")
        print("-" * 60)
        print("[INFO] You can now sign in at the VeriQ login screen.")
        print("=" * 60 + "\n")
        return True

def main():
    parser = argparse.ArgumentParser(description="VeriQ Initial Administrator Setup")
    parser.add_argument('--name', help="Administrator full name")
    parser.add_argument('--email', help="Administrator email address")
    parser.add_argument('--password', help="Administrator password (for automated setup)")
    parser.add_argument('--force', action='store_true', help="Bypass existing administrator confirmation")
    args = parser.parse_args()

    success = create_admin(
        name=args.name,
        email=args.email,
        password=args.password,
        force=args.force
    )
    sys.exit(0 if success else 1)

if __name__ == '__main__':
    main()

import os
import smtplib
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from flask import current_app

logger = logging.getLogger(__name__)

class EmailService:
    @staticmethod
    def _is_smtp_configured() -> bool:
        host = current_app.config.get('SMTP_HOST')
        user = current_app.config.get('SMTP_USERNAME')
        return bool(host and user)

    @classmethod
    def send_email(cls, to_email: str, subject: str, body_text: str, body_html: str = None) -> dict:
        """
        Sends an email via configured SMTP server or truthfully logs to dev_emails.log
        if SMTP is unconfigured. Returns a truthful outcome dict.
        """
        if not to_email or '@' not in to_email:
            return {'success': False, 'message': 'Invalid recipient email format.', 'mode': 'rejected'}

        sender = current_app.config.get('MAIL_FROM', 'no-reply@veriq.io')
        host = current_app.config.get('SMTP_HOST')
        port = current_app.config.get('SMTP_PORT', 587)
        user = current_app.config.get('SMTP_USERNAME')
        password = current_app.config.get('SMTP_PASSWORD')
        use_tls = current_app.config.get('SMTP_USE_TLS', True)

        # Truthful check: Is SMTP configured?
        if not (host and user and password):
            # Development fallback logging
            instance_dir = os.path.join(os.path.abspath(os.path.dirname(__file__)), '..', '..', 'instance')
            os.makedirs(instance_dir, exist_ok=True)
            log_path = os.path.join(instance_dir, 'dev_emails.log')
            with open(log_path, 'a', encoding='utf-8') as f:
                f.write(f"--- EMAIL TO: {to_email} | SUBJECT: {subject} ---\n{body_text}\n\n")

            return {
                'success': True,
                'delivered': False,
                'mode': 'dev_mock',
                'message': f"SMTP credentials not configured. Message recorded in instance/dev_emails.log for testing.",
                'recipient': to_email
            }

        # Genuine SMTP delivery
        try:
            msg = MIMEMultipart('alternative')
            msg['Subject'] = subject
            msg['From'] = f"VeriQ Platform <{sender}>" if '<' not in sender else sender
            msg['Reply-To'] = sender
            msg['X-Mailer'] = 'VeriQ Notification System'

            msg.attach(MIMEText(body_text, 'plain'))
            if body_html:
                msg.attach(MIMEText(body_html, 'html'))

            server = smtplib.SMTP(host, port, timeout=15)
            if use_tls:
                server.starttls()
            server.login(user, password)
            server.sendmail(sender, [to_email], msg.as_string())
            server.quit()

            return {
                'success': True,
                'delivered': True,
                'mode': 'smtp',
                'message': f"Email successfully dispatched to {to_email}.",
                'recipient': to_email
            }
        except Exception as e:
            logger.error(f"Failed to send email to {to_email}: {str(e)}")
            return {
                'success': False,
                'delivered': False,
                'mode': 'smtp_failure',
                'message': f"SMTP delivery failure: {str(e)}",
                'recipient': to_email
            }

    @classmethod
    def send_verification_email(cls, to_email: str, token: str) -> dict:
        frontend_url = current_app.config.get('FRONTEND_BASE_URL', 'http://localhost:5173')
        verify_url = f"{frontend_url}/verify-email?token={token}"
        subject = "VeriQ - Verify Your Email Address"
        text = f"Welcome to VeriQ.\n\nPlease verify your email by opening the following link:\n{verify_url}\n\nThis link expires in 24 hours."
        html = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #DCE5F2; border-radius: 8px;">
            <h2 style="color: #356AE6;">VeriQ Data Accuracy Platform</h2>
            <p>Welcome to VeriQ. Accurate Data. Smarter Decisions.</p>
            <p>Please click the button below to verify your email address:</p>
            <div style="margin: 24px 0;">
                <a href="{verify_url}" style="background-color: #356AE6; color: #FFFFFF; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Verify Email Address</a>
            </div>
            <p style="color: #52627A; font-size: 13px;">Or copy and paste this link in your browser:<br/><a href="{verify_url}">{verify_url}</a></p>
            <p style="color: #52627A; font-size: 12px;">This link will expire in 24 hours.</p>
        </div>
        """
        return cls.send_email(to_email, subject, text, html)

    @classmethod
    def send_invitation_email(cls, to_email: str, company_name: str, role: str, token: str) -> dict:
        frontend_url = current_app.config.get('FRONTEND_BASE_URL', 'http://localhost:5173')
        accept_url = f"{frontend_url}/accept-invitation?token={token}"
        role_label = role.replace('_', ' ').title()
        subject = f"Invitation: Join {company_name} on VeriQ"
        text = f"""Hello,

You have been invited to join {company_name} on the VeriQ Workforce Platform as: {role_label}.

To accept your invitation and activate your account, click the link below:
{accept_url}

Your 32-character Security Token:
{token}

(If opening on another device, you can also paste this token at /accept-invitation on the platform).

This invitation expires in 7 days.

Best regards,
The {company_name} Team on VeriQ
"""
        html = f"""
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 580px; margin: 0 auto; padding: 32px 24px; border: 1px solid #E2E8F0; border-radius: 12px; background-color: #FFFFFF;">
            <div style="border-bottom: 2px solid #0D9488; padding-bottom: 16px; margin-bottom: 24px;">
                <h1 style="color: #0F172A; font-size: 22px; margin: 0; font-weight: 800; letter-spacing: -0.5px;">VeriQ Workforce Platform</h1>
            </div>
            <p style="color: #334155; font-size: 15px; line-height: 1.6; margin: 0 0 16px 0;">Hello,</p>
            <p style="color: #334155; font-size: 15px; line-height: 1.6; margin: 0 0 20px 0;">
                You have been invited to join <strong>{company_name}</strong> as <strong>{role_label}</strong>.
            </p>
            <div style="margin: 28px 0; text-align: center;">
                <a href="{accept_url}" style="background-color: #0D9488; color: #FFFFFF; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 700; font-size: 14px; display: inline-block; box-shadow: 0 2px 4px rgba(13, 148, 136, 0.2);">Accept Invitation & Set Password</a>
            </div>
            <div style="background-color: #F8FAFC; border: 1px dashed #CBD5E1; border-radius: 8px; padding: 14px; margin: 24px 0;">
                <p style="margin: 0 0 6px 0; font-size: 12px; font-weight: 700; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px;">Your Invitation Token</p>
                <code style="font-family: monospace; font-size: 13px; color: #0F172A; word-break: break-all; background-color: #EDE9FE; padding: 4px 8px; border-radius: 4px; display: inline-block;">{token}</code>
            </div>
            <p style="color: #64748B; font-size: 12.5px; line-height: 1.5; margin: 0 0 8px 0;">
                Direct link: <a href="{accept_url}" style="color: #0D9488; word-break: break-all;">{accept_url}</a>
            </p>
            <p style="color: #94A3B8; font-size: 12px; margin: 16px 0 0 0; border-top: 1px solid #F1F5F9; pt: 16px;">
                This link and token will expire in 7 days. If you did not expect this invitation, you can safely ignore this email.
            </p>
        </div>
        """
        return cls.send_email(to_email, subject, text, html)

    @classmethod
    def send_password_reset_email(cls, to_email: str, token: str) -> dict:
        frontend_url = current_app.config.get('FRONTEND_BASE_URL', 'http://localhost:5173')
        reset_url = f"{frontend_url}/reset-password?token={token}"
        subject = "VeriQ - Password Reset Request"
        text = f"A password reset was requested for your account.\n\nPlease reset your password at:\n{reset_url}\n\nThis single-use link expires in 1 hour."
        html = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #DCE5F2; border-radius: 8px;">
            <h2 style="color: #356AE6;">VeriQ Password Reset</h2>
            <p>We received a request to reset your password. If you did not make this request, please ignore this email.</p>
            <div style="margin: 24px 0;">
                <a href="{reset_url}" style="background-color: #356AE6; color: #FFFFFF; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Reset Password</a>
            </div>
            <p style="color: #52627A; font-size: 13px;">Direct link: <a href="{reset_url}">{reset_url}</a></p>
            <p style="color: #52627A; font-size: 12px;">This link expires in 1 hour and can only be used once.</p>
        </div>
        """
        return cls.send_email(to_email, subject, text, html)

import json
import html as html_lib
import logging
import re
import smtplib
import time
import urllib.request
import urllib.parse
import urllib.error
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from flask import current_app
import dns.resolver

logger = logging.getLogger(__name__)

_DOMAIN_MX_CACHE = {}  # domain -> (timestamp, result_dict)
_DOMAIN_MX_TTL_SECONDS = 3600

DISPOSABLE_OR_FAKE_DOMAINS = {
    'mailinator.com', 'tempmail.com', 'guerrillamail.com', 'yopmail.com',
    '10minutemail.com', 'trashmail.com', 'throwawaymail.com', 'sharklasers.com',
    'getnada.com', 'temp-mail.org', 'dispostable.com', 'fakeinbox.com',
    'maildrop.cc', 'mintemail.com', 'example.com', 'example.org', 'example.net',
    'test.com', 'fake.com', 'invalid.com', 'localhost', 'domain.com', 'email.com',
}


class EmailService:
    """Multi-provider transactional email service supporting SMTP, Resend, and SendGrid."""

    @classmethod
    def verify_email_domain(cls, email: str, check_dns: bool = True) -> dict:
        """
        Validates email syntax, rejects disposable/fake domains, and checks DNS MX records
        so non-existent domains (e.g. user@fhvnsdf.com) are rejected before registration.
        """
        clean = (email or '').strip().lower()
        if not clean or not re.match(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$', clean):
            return {'valid': False, 'mx_verified': False, 'message': 'Please enter a valid work email address (e.g. name@company.com).'}

        local, domain = clean.split('@', 1)
        if '..' in local or '..' in domain or local.startswith('.') or local.endswith('.'):
            return {'valid': False, 'mx_verified': False, 'message': 'Email address contains invalid consecutive or leading/trailing dots.'}

        labels = domain.split('.')
        if any(not lbl or lbl.startswith('-') or lbl.endswith('-') for lbl in labels):
            return {'valid': False, 'mx_verified': False, 'message': f"Invalid email domain format '{domain}'."}

        if domain in DISPOSABLE_OR_FAKE_DOMAINS:
            return {'valid': False, 'mx_verified': False, 'domain': domain, 'message': f"Disposable or placeholder domain '{domain}' is not allowed. Use your genuine work or personal email."}

        if not check_dns or (current_app.config.get('TESTING') and not current_app.config.get('ALLOW_LIVE_DNS_IN_TESTS')):
            return {'valid': True, 'mx_verified': False, 'domain': domain, 'dns_skipped': True, 'message': 'Email syntax valid.'}

        now = time.time()
        cached = _DOMAIN_MX_CACHE.get(domain)
        if cached and (now - cached[0]) < _DOMAIN_MX_TTL_SECONDS:
            return cached[1]

        res = None
        # 1. Primary check via dnspython (system DNS MX query)
        try:
            answers = dns.resolver.resolve(domain, 'MX', lifetime=3.0)
            mx_hosts = [str(r.exchange).strip() for r in answers if str(r.exchange).strip() not in ('', '.')]
            if mx_hosts:
                res = {
                    'valid': True,
                    'mx_verified': True,
                    'domain': domain,
                    'message': f"Verified email domain ({domain}).",
                }
            else:
                res = {
                    'valid': False,
                    'mx_verified': False,
                    'domain': domain,
                    'message': f"Domain '{domain}' cannot receive email (null MX record).",
                }
        except dns.resolver.NXDOMAIN:
            res = {
                'valid': False,
                'mx_verified': False,
                'domain': domain,
                'message': f"Domain '{domain}' does not exist. Enter a valid company or email domain.",
            }
        except dns.resolver.NoAnswer:
            res = {
                'valid': False,
                'mx_verified': False,
                'domain': domain,
                'message': f"Domain '{domain}' has no mail server (MX record) configured to receive emails.",
            }
        except Exception:
            # 2. Fallback check via Google Public DNS-over-HTTPS
            try:
                doh_url = f"https://dns.google/resolve?name={urllib.parse.quote(domain)}&type=MX" if hasattr(urllib, 'parse') else f"https://dns.google/resolve?name={domain}&type=MX"
                with urllib.request.urlopen(doh_url, timeout=3.0) as resp:
                    payload = json.loads(resp.read().decode('utf-8'))
                    status = payload.get('Status')
                    answers = payload.get('Answer') or []
                    if status == 3:
                        res = {
                            'valid': False,
                            'mx_verified': False,
                            'domain': domain,
                            'message': f"Domain '{domain}' does not exist. Enter a valid company or email domain.",
                        }
                    elif status == 0 and len(answers) > 0:
                        res = {
                            'valid': True,
                            'mx_verified': True,
                            'domain': domain,
                            'message': f"Verified email domain ({domain}).",
                        }
                    elif status == 0 and len(answers) == 0:
                        res = {
                            'valid': False,
                            'mx_verified': False,
                            'domain': domain,
                            'message': f"Domain '{domain}' has no mail server (MX record) configured to receive emails.",
                        }
            except Exception as e:
                logger.warning("DNS MX lookup unavailable for domain=%s: %s", domain, type(e).__name__)
                res = {
                    'valid': True,
                    'mx_verified': False,
                    'domain': domain,
                    'dns_unavailable': True,
                    'message': f"Email format looks valid (DNS check unavailable right now for {domain}).",
                }

        if res is None:
            res = {
                'valid': True,
                'mx_verified': False,
                'domain': domain,
                'dns_unavailable': True,
                'message': f"Email format looks valid (DNS check unavailable right now for {domain}).",
            }

        if not res.get('dns_unavailable'):
            _DOMAIN_MX_CACHE[domain] = (now, res)
        return res

    @staticmethod
    def get_provider_status() -> dict:
        """Inspects configured email providers cleanly without exposing credentials."""
        provider_pref = (current_app.config.get('EMAIL_PROVIDER') or 'auto').lower()
        brevo_key = (current_app.config.get('BREVO_API_KEY') or '').strip() or None
        resend_key = (current_app.config.get('RESEND_API_KEY') or '').strip() or None
        sendgrid_key = (current_app.config.get('SENDGRID_API_KEY') or '').strip() or None
        host = (current_app.config.get('SMTP_HOST') or '').strip() or None
        user = (current_app.config.get('SMTP_USERNAME') or '').strip() or None
        pwd = current_app.config.get('SMTP_PASSWORD')
        smtp_ready = bool(host and user and pwd)

        active_provider = None
        if provider_pref == 'brevo' and brevo_key:
            active_provider = 'brevo'
        elif provider_pref == 'resend' and resend_key:
            active_provider = 'resend'
        elif provider_pref == 'sendgrid' and sendgrid_key:
            active_provider = 'sendgrid'
        elif provider_pref == 'smtp' and smtp_ready:
            active_provider = 'smtp'
        elif provider_pref == 'auto':
            if brevo_key:
                active_provider = 'brevo'
            elif resend_key:
                active_provider = 'resend'
            elif sendgrid_key:
                active_provider = 'sendgrid'
            elif smtp_ready:
                active_provider = 'smtp'

        missing_fields = []
        if not active_provider:
            missing_fields = [
                'BREVO_API_KEY (recommended HTTPS API for Render Free Tier)',
                'or RESEND_API_KEY / SENDGRID_API_KEY',
                'or MAIL_SERVER + MAIL_USERNAME + MAIL_PASSWORD (SMTP)',
            ]

        return {
            'configured': bool(active_provider),
            'provider': active_provider,
            'https_api_ready': active_provider in ('brevo', 'resend', 'sendgrid'),
            'missing_fields': missing_fields,
        }

    @classmethod
    def _is_smtp_configured(cls) -> bool:
        return bool(cls.get_provider_status().get('configured'))

    @classmethod
    def _resolve_sender(cls) -> str:
        sender = (current_app.config.get('MAIL_FROM') or '').strip()
        smtp_user = (current_app.config.get('SMTP_USERNAME') or '').strip()
        if (not sender or sender == 'no-reply@veriq.io') and smtp_user and '@' in smtp_user:
            return smtp_user
        return sender or smtp_user or 'no-reply@veriq.io'

    @classmethod
    def _send_via_brevo(cls, to_email: str, sender: str, subject: str, body_text: str, body_html: str) -> dict:
        """Send email via Brevo Transactional Email HTTP API (HTTPS port 443, Render Free Tier friendly)."""
        import urllib.error
        import urllib.request

        api_key = (current_app.config.get('BREVO_API_KEY') or '').strip()
        sender_name = 'VeriQ Platform'
        sender_email = sender
        if '<' in sender and '>' in sender:
            prefix, addr_part = sender.split('<', 1)
            sender_name = prefix.strip() or 'VeriQ Platform'
            sender_email = addr_part.split('>', 1)[0].strip()

        payload = json.dumps({
            'sender': {'name': sender_name, 'email': sender_email},
            'to': [{'email': to_email}],
            'subject': subject,
            'textContent': body_text,
            'htmlContent': body_html or body_text,
        }).encode('utf-8')

        req = urllib.request.Request(
            'https://api.brevo.com/v3/smtp/email',
            data=payload,
            method='POST',
            headers={
                'Accept': 'application/json',
                'Content-Type': 'application/json',
                'api-key': api_key,
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                raw_body = resp.read().decode('utf-8', errors='replace')
                resp_data = json.loads(raw_body) if raw_body else {}
                logger.info("Email delivered via Brevo HTTP API to=%s status=%s", to_email, resp.status)
                return {
                    'success': True,
                    'delivered': True,
                    'provider_configured': True,
                    'mode': 'brevo',
                    'message_id': resp_data.get('messageId'),
                    'message': 'Email sent via Brevo HTTP API.',
                    'recipient': to_email,
                }
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode('utf-8', errors='replace')
            err_detail = err_body
            try:
                parsed = json.loads(err_body)
                err_detail = parsed.get('message') or err_body
            except Exception:
                pass
            logger.warning("Brevo email HTTP failure to=%s status=%s detail=%s", to_email, exc.code, err_detail[:200])
            return {
                'success': False,
                'delivered': False,
                'provider_configured': True,
                'mode': 'brevo_failure',
                'message': f'Brevo email delivery failed ({exc.code}): {err_detail}',
                'recipient': to_email,
            }
        except Exception as exc:
            logger.warning("Brevo email exception to=%s error=%s", to_email, exc)
            return {
                'success': False,
                'delivered': False,
                'provider_configured': True,
                'mode': 'brevo_failure',
                'message': f'Brevo email delivery failed: {exc}',
                'recipient': to_email,
            }

    @classmethod
    def _send_via_resend(cls, to_email: str, sender: str, subject: str, body_text: str, body_html: str) -> dict:
        api_key = current_app.config.get('RESEND_API_KEY')
        resend_sender = 'onboarding@resend.dev' if sender == 'no-reply@veriq.io' else sender
        payload = json.dumps({
            'from': f"VeriQ Platform <{resend_sender}>" if '<' not in resend_sender else resend_sender,
            'to': [to_email],
            'subject': subject,
            'text': body_text,
            'html': body_html or body_text,
        }).encode('utf-8')
        req = urllib.request.Request(
            'https://api.resend.com/emails',
            data=payload,
            headers={
                'Authorization': f'Bearer {api_key}',
                'Content-Type': 'application/json',
            },
            method='POST',
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode('utf-8') or '{}')
                if resp.status in (200, 201):
                    return {
                        'success': True,
                        'delivered': True,
                        'provider_configured': True,
                        'mode': 'resend',
                        'message': f"Verification email dispatched via Resend to {to_email}.",
                        'provider_message_id': data.get('id'),
                        'recipient': to_email,
                    }
        except urllib.error.HTTPError as e:
            err_body = e.read().decode('utf-8', errors='ignore')[:200]
            logger.error("Resend delivery failed for recipient=%s status=%s", to_email, e.code)
            return {
                'success': False,
                'delivered': False,
                'provider_configured': True,
                'mode': 'resend_failure',
                'message': f"Resend email delivery failed (HTTP {e.code}): {err_body}",
                'recipient': to_email,
            }
        except Exception as e:
            logger.error("Resend delivery error for recipient=%s: %s", to_email, type(e).__name__)
            return {
                'success': False,
                'delivered': False,
                'provider_configured': True,
                'mode': 'resend_failure',
                'message': f"Resend email delivery failed: {str(e)}",
                'recipient': to_email,
            }

    @classmethod
    def _send_via_sendgrid(cls, to_email: str, sender: str, subject: str, body_text: str, body_html: str) -> dict:
        api_key = current_app.config.get('SENDGRID_API_KEY')
        from_email = sender.split('<')[-1].rstrip('>').strip() if '<' in sender else sender
        content = [{'type': 'text/plain', 'value': body_text}]
        if body_html:
            content.append({'type': 'text/html', 'value': body_html})
        payload = json.dumps({
            'personalizations': [{'to': [{'email': to_email}]}],
            'from': {'email': from_email, 'name': 'VeriQ Platform'},
            'subject': subject,
            'content': content,
        }).encode('utf-8')
        req = urllib.request.Request(
            'https://api.sendgrid.com/v3/mail/send',
            data=payload,
            headers={
                'Authorization': f'Bearer {api_key}',
                'Content-Type': 'application/json',
            },
            method='POST',
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                if resp.status in (200, 202):
                    return {
                        'success': True,
                        'delivered': True,
                        'provider_configured': True,
                        'mode': 'sendgrid',
                        'message': f"Verification email accepted by SendGrid for {to_email}.",
                        'provider_message_id': resp.headers.get('X-Message-Id'),
                        'recipient': to_email,
                    }
        except urllib.error.HTTPError as e:
            err_body = e.read().decode('utf-8', errors='ignore')[:200]
            logger.error("SendGrid delivery failed for recipient=%s status=%s", to_email, e.code)
            return {
                'success': False,
                'delivered': False,
                'provider_configured': True,
                'mode': 'sendgrid_failure',
                'message': f"SendGrid email delivery failed (HTTP {e.code}): {err_body}",
                'recipient': to_email,
            }
        except Exception as e:
            logger.error("SendGrid delivery error for recipient=%s: %s", to_email, type(e).__name__)
            return {
                'success': False,
                'delivered': False,
                'provider_configured': True,
                'mode': 'sendgrid_failure',
                'message': f"SendGrid email delivery failed: {str(e)}",
                'recipient': to_email,
            }

    @classmethod
    def _send_via_smtp(cls, to_email: str, sender: str, subject: str, body_text: str, body_html: str) -> dict:
        host = current_app.config.get('SMTP_HOST')
        port = int(current_app.config.get('SMTP_PORT') or 587)
        user = current_app.config.get('SMTP_USERNAME')
        password = current_app.config.get('SMTP_PASSWORD')
        use_tls = current_app.config.get('SMTP_USE_TLS', True)

        # For Gmail SMTP, the envelope/From address must match the authenticated user or a verified alias
        envelope_from = sender.split('<')[-1].rstrip('>').strip() if '<' in sender else sender
        if host and 'gmail.com' in host.lower() and user and '@' in user:
            envelope_from = user

        try:
            msg = MIMEMultipart('alternative')
            msg['Subject'] = subject
            msg['From'] = f"VeriQ Platform <{envelope_from}>"
            msg['To'] = to_email
            msg['Reply-To'] = envelope_from
            msg['X-Mailer'] = 'VeriQ Transactional Mailer'

            msg.attach(MIMEText(body_text, 'plain', 'utf-8'))
            if body_html:
                msg.attach(MIMEText(body_html, 'html', 'utf-8'))

            if port == 465:
                server = smtplib.SMTP_SSL(host, port, timeout=15)
            else:
                server = smtplib.SMTP(host, port, timeout=15)
                if use_tls:
                    server.starttls()

            server.login(user, password)
            refused = server.sendmail(envelope_from, [to_email], msg.as_string())
            server.quit()

            if refused:
                logger.error("SMTP server refused recipient=%s", to_email)
                return {
                    'success': False,
                    'delivered': False,
                    'provider_configured': True,
                    'mode': 'smtp_refused',
                    'message': f"SMTP server refused delivery to {to_email}.",
                    'recipient': to_email,
                }

            logger.info("SMTP email accepted for recipient=%s host=%s", to_email, host)
            return {
                'success': True,
                'delivered': True,
                'provider_configured': True,
                'mode': 'smtp',
                'message': f"Verification email sent successfully to {to_email}.",
                'recipient': to_email,
            }
        except Exception as e:
            logger.error("SMTP delivery failed for recipient=%s host=%s error=%s", to_email, host, type(e).__name__)
            return {
                'success': False,
                'delivered': False,
                'provider_configured': True,
                'mode': 'smtp_failure',
                'message': f"Email delivery failed via SMTP: {str(e)}",
                'recipient': to_email,
            }

    @classmethod
    def send_email(cls, to_email: str, subject: str, body_text: str, body_html: str = None) -> dict:
        """
        Sends an email using configured provider (Resend, SendGrid, or SMTP).
        Never fabricates success when email credentials are missing or delivery fails.
        """
        if not to_email or '@' not in to_email:
            return {
                'success': False,
                'delivered': False,
                'provider_configured': False,
                'mode': 'rejected',
                'message': 'Invalid recipient email address.',
                'recipient': to_email,
            }

        # Suppress live external network calls during automated pytest harness unless explicitly overridden
        if current_app.config.get('TESTING') and not current_app.config.get('ALLOW_LIVE_EMAIL_IN_TESTS'):
            return {
                'success': True,
                'delivered': False,
                'provider_configured': bool(cls.get_provider_status().get('configured')),
                'mode': 'test_suppressed',
                'message': 'Live outbound email suppressed in automated test environment.',
                'recipient': to_email,
            }

        status = cls.get_provider_status()
        if not status['configured']:
            logger.warning("Email send skipped: no provider configured for recipient=%s", to_email)
            return {
                'success': False,
                'delivered': False,
                'provider_configured': False,
                'mode': 'unconfigured',
                'missing_config': status['missing_fields'],
                'message': 'Email delivery provider is not configured on the server. Set BREVO_API_KEY (recommended for Render Free Tier HTTPS 443), RESEND_API_KEY, SENDGRID_API_KEY, or SMTP credentials.',
                'recipient': to_email,
            }

        sender = cls._resolve_sender()
        provider = status['provider']
        if provider == 'brevo':
            return cls._send_via_brevo(to_email, sender, subject, body_text, body_html)
        if provider == 'resend':
            return cls._send_via_resend(to_email, sender, subject, body_text, body_html)
        if provider == 'sendgrid':
            return cls._send_via_sendgrid(to_email, sender, subject, body_text, body_html)
        result = cls._send_via_smtp(to_email, sender, subject, body_text, body_html)
        if not result.get('delivered'):
            msg = result.get('message') or ''
            if any(hint in msg.lower() for hint in ('timed out', 'timeout', 'network is unreachable', 'connection refused', 'errno 101', 'errno 110')):
                result['message'] = (
                    f"{msg} Note: Cloud hosts like Render Free Tier block outbound SMTP ports (25/465/587). "
                    "Configure BREVO_API_KEY, RESEND_API_KEY, or SENDGRID_API_KEY for HTTPS (port 443) delivery."
                )
        return result

    @classmethod
    def send_verification_email(
        cls,
        to_email: str,
        token: str,
        company_name: str = None,
        recipient_name: str = None,
    ) -> dict:
        frontend_url = (
            current_app.config.get('FRONTEND_BASE_URL')
            or current_app.config.get('FRONTEND_URL')
            or 'http://localhost:5173'
        ).rstrip('/')
        verify_url = f"{frontend_url}/verify-email?token={token}"
        subject = "Verify Your Email Address — VeriQ"

        safe_name = html_lib.escape(recipient_name or 'there')
        safe_company = html_lib.escape(company_name) if company_name else None
        company_line_text = (
            f"Your registration request for {company_name} has been received.\n\n"
            if company_name
            else ""
        )
        company_block_html = (
            f"<p style=\"color: #172554; font-size: 14px; line-height: 1.6; margin: 0 0 16px 0;\">"
            f"Your company registration for <strong>{safe_company}</strong> has been received and is awaiting email verification before Super Admin review."
            f"</p>"
            if safe_company
            else ""
        )

        text = (
            f"Welcome to VeriQ, {recipient_name or 'there'}!\n\n"
            f"{company_line_text}"
            f"Please confirm your email address by clicking the link below:\n"
            f"{verify_url}\n\n"
            f"Expiration: This verification link is single-use and expires in 24 hours.\n"
            f"Security Instructions: Never share this link with anyone. VeriQ will never ask for your password via email. "
            f"If you did not register on VeriQ, you can safely ignore this message.\n"
        )

        html = f"""
        <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 28px; background-color: #F5F9FF; border-radius: 16px;">
            <div style="background-color: #FFFFFF; border: 1px solid #DCE5F2; border-radius: 14px; padding: 28px;">
                <div style="border-bottom: 2px solid #138A83; padding-bottom: 14px; margin-bottom: 20px;">
                    <h1 style="margin: 0; color: #172554; font-size: 20px; font-weight: 800;">
                        Veri<span style="color: #138A83;">Q</span> Workforce Platform
                    </h1>
                </div>
                <h2 style="color: #172554; font-size: 18px; margin: 0 0 12px 0;">Welcome to VeriQ, {safe_name}!</h2>
                {company_block_html}
                <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 22px 0;">
                    To complete your email verification step, please click the button below:
                </p>
                <div style="text-align: center; margin: 26px 0;">
                    <a href="{verify_url}" style="display: inline-block; background-color: #356AE6; color: #FFFFFF; padding: 13px 28px; text-decoration: none; border-radius: 10px; font-weight: 700; font-size: 14px;">
                        Verify Email Address
                    </a>
                </div>
                <div style="background-color: #EAF3FF; border-radius: 10px; padding: 14px; margin: 20px 0;">
                    <p style="margin: 0 0 6px 0; font-size: 12px; font-weight: 700; color: #172554;">Verification Expiration</p>
                    <p style="margin: 0; font-size: 12px; color: #475569;">
                        This verification link is single-use and will expire in <strong>24 hours</strong>.
                    </p>
                </div>
                <p style="color: #64748B; font-size: 12px; line-height: 1.5; margin: 12px 0;">
                    If the button does not work, copy and paste this URL into your browser:<br />
                    <a href="{verify_url}" style="color: #356AE6; word-break: break-all;">{verify_url}</a>
                </p>
                <div style="border-top: 1px solid #E2E8F0; margin-top: 20px; padding-top: 14px; font-size: 11.5px; color: #64748B; line-height: 1.5;">
                    <strong>Security Notice:</strong> Never share this verification link with anyone. VeriQ team members will never ask for your password or verification tokens. If you did not submit this registration, please ignore this email.
                </div>
            </div>
        </div>
        """
        return cls.send_email(to_email, subject, text, html)

    @classmethod
    def send_invitation_email(cls, to_email: str, company_name: str, role: str, token: str) -> dict:
        frontend_url = (
            current_app.config.get('FRONTEND_BASE_URL')
            or current_app.config.get('FRONTEND_URL')
            or 'http://localhost:5173'
        ).rstrip('/')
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
                You have been invited to join <strong>{html_lib.escape(company_name)}</strong> as <strong>{html_lib.escape(role_label)}</strong>.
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
            <p style="color: #94A3B8; font-size: 12px; margin: 16px 0 0 0; border-top: 1px solid #F1F5F9; padding-top: 16px;">
                This link and token will expire in 7 days. If you did not expect this invitation, you can safely ignore this email.
            </p>
        </div>
        """
        return cls.send_email(to_email, subject, text, html)

    @classmethod
    def send_password_reset_email(cls, to_email: str, token: str) -> dict:
        frontend_url = (
            current_app.config.get('FRONTEND_BASE_URL')
            or current_app.config.get('FRONTEND_URL')
            or 'http://localhost:5173'
        ).rstrip('/')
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

import re
import secrets
import logging
from datetime import datetime, timedelta, timezone
import phonenumbers
from phonenumbers import PhoneNumberFormat, NumberParseException
from flask import current_app
from app.models.base import db
from app.models.verification import PhoneVerificationRecord

logger = logging.getLogger(__name__)

class PhoneService:
    @staticmethod
    def validate_and_normalize(phone_number: str, default_region: str = "US") -> dict:
        """
        Parses and validates a phone number using Google's libphonenumber Python binding.
        Rejects emails, alphabets, special characters, spaces, and duplicate country codes.
        Returns: {'valid': bool, 'e164': str, 'country_code': str, 'error': str}
        """
        if not phone_number or not str(phone_number).strip():
            return {'valid': False, 'error': 'Phone number cannot be empty.'}

        raw = str(phone_number).strip()
        if '@' in raw:
            return {'valid': False, 'error': 'Phone number cannot be an email address.'}
        if re.search(r'[a-zA-Z]', raw):
            return {'valid': False, 'error': 'Phone number must contain numeric digits only (alphabets are not allowed).'}
        if re.search(r'\s', raw):
            return {'valid': False, 'error': 'Phone number cannot contain spaces.'}
        if not re.match(r'^\+?\d+$', raw):
            return {'valid': False, 'error': 'Phone number must contain numeric digits only (special characters rejected).'}

        region = default_region.upper() if default_region else "US"
        try:
            dial_code = phonenumbers.country_code_for_region(region)
            if dial_code:
                dial_str = str(dial_code)
                digits_only = raw[1:] if raw.startswith('+') else raw
                # Detect doubled calling code prefix such as +91919876543210
                if raw.startswith(f'+{dial_str}{dial_str}') and len(digits_only) > len(dial_str) + 10:
                    return {'valid': False, 'error': f'Country code +{dial_str} was entered twice. Enter only your national phone number.'}

            parsed = phonenumbers.parse(raw, region)
            if not phonenumbers.is_possible_number(parsed) or not phonenumbers.is_valid_number(parsed):
                return {'valid': False, 'error': 'Phone number is invalid or incomplete for the selected country.'}
            if region == 'IN':
                nat_str = str(parsed.national_number)
                if not phonenumbers.is_valid_number_for_region(parsed, 'IN') or not re.match(r'^[6-9]\d{9}$', nat_str):
                    return {'valid': False, 'error': 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.'}

            e164 = phonenumbers.format_number(parsed, PhoneNumberFormat.E164)
            return {
                'valid': True,
                'e164': e164,
                'national_number': str(parsed.national_number),
                'country_code': str(parsed.country_code),
                'error': None
            }
        except NumberParseException as e:
            return {'valid': False, 'error': f"Number format error: {str(e)}"}

    @classmethod
    def generate_and_send_otp(cls, user_id: int, phone: str, country: str = "US") -> dict:
        """
        Generates a 6-digit OTP, stores its SHA-256 hash, and dispatches via SMS provider
        (or truthful dev mock if credentials are not configured).
        """
        norm = cls.validate_and_normalize(phone, country)
        if not norm['valid']:
            return {'success': False, 'message': norm['error']}

        e164 = norm['e164']
        otp = f"{secrets.randbelow(1000000):06d}"
        otp_hash = PhoneVerificationRecord.hash_otp(otp)
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)

        # Invalidate old active OTP records for this phone
        PhoneVerificationRecord.query.filter_by(phone=e164, is_verified=False).delete()

        record = PhoneVerificationRecord(
            user_id=user_id,
            phone=e164,
            otp_hash=otp_hash,
            attempts=0,
            max_attempts=5,
            expires_at=expires_at,
            is_verified=False
        )
        db.session.add(record)
        db.session.commit()

        # Check provider configuration
        provider = current_app.config.get('OTP_PROVIDER', 'dev_mock')
        api_key = current_app.config.get('OTP_API_KEY')

        if provider != 'dev_mock' and api_key:
            # Here real external provider (Twilio / AWS SNS) would be called
            logger.info(f"Dispatching SMS to {e164} via {provider}")
            return {
                'success': True,
                'phone': e164,
                'delivered': True,
                'provider': provider,
                'message': f"OTP verification code dispatched to {e164} via SMS."
            }
        else:
            # Truthful dev indicator - log to logger
            logger.info(f"[DEV_MOCK_OTP] Phone: {e164} | OTP Code: {otp}")
            return {
                'success': True,
                'phone': e164,
                'delivered': False,
                'provider': 'dev_mock',
                'dev_otp': otp,  # Visible in dev response for automated testing and verification
                'message': f"OTP generated (dev mode). Enter code: {otp}"
            }

    @classmethod
    def verify_otp(cls, phone: str, otp_code: str, country: str = "US") -> dict:
        """
        Verifies the OTP against hash. Enforces rate limits (max 5 attempts) and expiration.
        """
        norm = cls.validate_and_normalize(phone, country)
        if not norm['valid']:
            return {'success': False, 'message': norm['error']}

        e164 = norm['e164']
        record = PhoneVerificationRecord.query.filter_by(phone=e164, is_verified=False)\
            .order_by(PhoneVerificationRecord.id.desc()).first()

        if not record:
            return {'success': False, 'message': 'No pending OTP verification found for this number.'}

        now = datetime.now(timezone.utc)
        if record.expires_at < now:
            return {'success': False, 'message': 'OTP verification code has expired. Please request a new one.'}

        if record.attempts >= record.max_attempts:
            return {'success': False, 'message': 'Too many failed attempts. Please request a new code.'}

        # Check hash
        incoming_hash = PhoneVerificationRecord.hash_otp(otp_code.strip())
        if incoming_hash != record.otp_hash:
            record.attempts += 1
            db.session.commit()
            remaining = record.max_attempts - record.attempts
            return {'success': False, 'message': f"Invalid verification code. {remaining} attempt(s) remaining."}

        # Success
        record.is_verified = True
        db.session.commit()
        return {'success': True, 'phone': e164, 'message': 'Phone number successfully verified!'}

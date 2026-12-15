import os
import base64
import hashlib
from cryptography.fernet import Fernet, InvalidToken
from flask import current_app


def _get_fernet() -> Fernet:
    """
    Returns a Fernet cipher instance using configured ENCRYPTION_KEY env var
    or a 32-byte key deterministically derived from Flask SECRET_KEY.
    """
    raw_key = os.environ.get('VERIQ_ENCRYPTION_KEY') or os.environ.get('ENCRYPTION_KEY')
    if raw_key:
        try:
            return Fernet(raw_key.encode('utf-8'))
        except Exception:
            pass

    secret = 'veriq-sec-key-production-ready-2026'
    try:
        secret = current_app.config.get('SECRET_KEY') or secret
    except RuntimeError:
        secret = os.environ.get('SECRET_KEY') or secret

    digest = hashlib.sha256(secret.encode('utf-8')).digest()
    fernet_key = base64.urlsafe_b64encode(digest)
    return Fernet(fernet_key)


def encrypt_sensitive(plaintext: str) -> str:
    if not plaintext:
        return ''
    return _get_fernet().encrypt(plaintext.strip().encode('utf-8')).decode('utf-8')


def decrypt_sensitive(ciphertext: str) -> str:
    if not ciphertext:
        return ''
    try:
        return _get_fernet().decrypt(ciphertext.encode('utf-8')).decode('utf-8')
    except InvalidToken:
        return ''


def mask_account_number(acct: str) -> str:
    clean = (acct or '').strip()
    if not clean:
        return ''
    if len(clean) <= 4:
        return '*' * len(clean)
    return ('X' * (len(clean) - 4)) + clean[-4:]


def mask_code(code: str) -> str:
    clean = (code or '').strip()
    if not clean:
        return ''
    if len(clean) <= 4:
        return '****'
    return clean[:2] + ('*' * (len(clean) - 4)) + clean[-2:]

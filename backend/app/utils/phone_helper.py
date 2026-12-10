import re
import phonenumbers
from phonenumbers import PhoneNumberFormat, NumberParseException

# Supported countries with ISO codes, dialing codes, and currency defaults
SUPPORTED_COUNTRIES = [
    {'name': 'India', 'code': 'IN', 'dial': '+91', 'currency': 'INR'},
    {'name': 'United States', 'code': 'US', 'dial': '+1', 'currency': 'USD'},
    {'name': 'United Kingdom', 'code': 'GB', 'dial': '+44', 'currency': 'USD'},
    {'name': 'Canada', 'code': 'CA', 'dial': '+1', 'currency': 'USD'},
    {'name': 'Australia', 'code': 'AU', 'dial': '+61', 'currency': 'USD'},
    {'name': 'Germany', 'code': 'DE', 'dial': '+49', 'currency': 'USD'},
    {'name': 'France', 'code': 'FR', 'dial': '+33', 'currency': 'USD'},
    {'name': 'Japan', 'code': 'JP', 'dial': '+81', 'currency': 'USD'},
    {'name': 'Singapore', 'code': 'SG', 'dial': '+65', 'currency': 'USD'},
    {'name': 'United Arab Emirates', 'code': 'AE', 'dial': '+971', 'currency': 'USD'},
    {'name': 'Netherlands', 'code': 'NL', 'dial': '+31', 'currency': 'USD'},
    {'name': 'Switzerland', 'code': 'CH', 'dial': '+41', 'currency': 'USD'},
    {'name': 'Brazil', 'code': 'BR', 'dial': '+55', 'currency': 'USD'},
    {'name': 'China', 'code': 'CN', 'dial': '+86', 'currency': 'USD'},
    {'name': 'Ireland', 'code': 'IE', 'dial': '+353', 'currency': 'USD'},
    {'name': 'Spain', 'code': 'ES', 'dial': '+34', 'currency': 'USD'},
    {'name': 'Italy', 'code': 'IT', 'dial': '+39', 'currency': 'USD'},
    {'name': 'South Africa', 'code': 'ZA', 'dial': '+27', 'currency': 'USD'},
    {'name': 'Mexico', 'code': 'MX', 'dial': '+52', 'currency': 'USD'},
    {'name': 'Sweden', 'code': 'SE', 'dial': '+46', 'currency': 'USD'},
    {'name': 'New Zealand', 'code': 'NZ', 'dial': '+64', 'currency': 'USD'},
    {'name': 'Philippines', 'code': 'PH', 'dial': '+63', 'currency': 'USD'},
    {'name': 'Indonesia', 'code': 'ID', 'dial': '+62', 'currency': 'USD'},
    {'name': 'Malaysia', 'code': 'MY', 'dial': '+60', 'currency': 'USD'},
    {'name': 'Saudi Arabia', 'code': 'SA', 'dial': '+966', 'currency': 'USD'},
    {'name': 'Nigeria', 'code': 'NG', 'dial': '+234', 'currency': 'USD'},
]

COUNTRY_MAP = {c['name'].lower(): c for c in SUPPORTED_COUNTRIES}
COUNTRY_CODE_MAP = {c['code'].upper(): c for c in SUPPORTED_COUNTRIES}

def get_country_info(country_name_or_code: str):
    if not country_name_or_code:
        return COUNTRY_MAP['india']
    val = str(country_name_or_code).strip()
    if val.upper() in COUNTRY_CODE_MAP:
        return COUNTRY_CODE_MAP[val.upper()]
    return COUNTRY_MAP.get(val.lower(), COUNTRY_MAP['india'])

DIAL_CODE_TO_COUNTRY = {c['dial']: c['name'] for c in SUPPORTED_COUNTRIES}

def infer_country_from_phone(phone: str, default_country: str = 'India') -> str:
    """Infer country name from international phone dialing prefix if present."""
    if not phone:
        return default_country
    phone_str = str(phone).strip()
    if phone_str.startswith('+'):
        # Check dial code prefixes ordered longest first
        for dial, c_name in sorted(DIAL_CODE_TO_COUNTRY.items(), key=lambda x: -len(x[0])):
            if phone_str.startswith(dial):
                return c_name
        try:
            parsed = phonenumbers.parse(phone_str, None)
            region = phonenumbers.region_code_for_number(parsed)
            if region and region in COUNTRY_CODE_MAP:
                return COUNTRY_CODE_MAP[region]['name']
            if parsed.country_code == 1:
                return 'United States'
        except Exception:
            pass
    return default_country

def validate_and_normalize_phone(phone: str, country: str = None) -> tuple[bool, str, str]:
    """
    Validates a phone number for the given country.
    Returns: (is_valid, normalized_e164_phone, error_message)
    """
    if not phone or not str(phone).strip():
        return False, '', 'Phone number is required'

    raw_phone = str(phone).strip()

    # If country is not explicitly provided or is default India, check if prefix indicates another country
    if raw_phone.startswith('+'):
        inferred = infer_country_from_phone(raw_phone, default_country=country or 'India')
        if inferred and (not country or country == 'India'):
            country = inferred

    country_info = get_country_info(country or 'India')
    region_code = country_info['code']

    try:
        # If user did not provide leading +, parse with region_code as default region
        parsed = phonenumbers.parse(raw_phone, region_code)
        if not phonenumbers.is_possible_number(parsed):
            return False, '', f"Phone number '{raw_phone}' has invalid length or structure for {country_info['name']} ({country_info['dial']})"

        e164_formatted = phonenumbers.format_number(parsed, PhoneNumberFormat.E164)
        return True, e164_formatted, ''
    except NumberParseException as e:
        return False, '', f"Invalid phone format for {country_info['name']}: {str(e)}"

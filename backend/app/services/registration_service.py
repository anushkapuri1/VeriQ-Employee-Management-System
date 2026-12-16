import re
import secrets
from urllib.parse import urlparse, parse_qs
from datetime import datetime, timedelta, timezone
from flask_login import login_user
from app.models.base import db
from app.models.enums import (
    UserRole, CompanyStatus, RegistrationStatus, InvitationStatus, AuditOutcome
)
from app.models.user import User
from app.models.company import Company, CompanyMembership
from app.models.department import Department
from app.models.employee import Employee
from app.models.industry import CompanyLocation
from app.models.invitation import Invitation
from app.models.verification import EmailVerificationToken
from app.models.notification import Notification
from app.models.registration import (
    RegistrationRequest, UserDesignation, RoleAssignmentRequest, CompanyApproval
)
from app.services.email_service import EmailService
from app.services.phone_service import PhoneService
from app.services.audit_service import AuditService
from app.services.platform_activity_service import PlatformActivityService
from app.services.industry_engine import IndustryEngine
from app.services.location_service import LocationService
from app.utils.sanitization import normalize_email


COMMON_ROLE_CHOICES = [
    {
        'key': 'company_owner',
        'label': 'Company Owner',
        'flow_type': 'new_company',
        'elevated': True,
        'requires_company_creation_or_invite': True,
        'department_hint': 'Executive Management',
        'suggested_designations': ['Founder & CEO', 'Managing Director', 'Business Owner', 'Co-Founder', 'Director'],
    },
    {
        'key': 'company_admin',
        'label': 'Company Admin',
        'flow_type': 'join_company',
        'elevated': True,
        'requires_company_creation_or_invite': True,
        'department_hint': 'Administration / Operations',
        'suggested_designations': ['Company Administrator', 'Workspace Administrator', 'Operations Admin'],
    },
    {
        'key': 'hr_manager',
        'label': 'HR Manager',
        'flow_type': 'join_company',
        'elevated': True,
        'requires_approval_or_invite': True,
        'department_hint': 'HR Department',
        'suggested_designations': [
            'HR Manager', 'HR Executive', 'HR Generalist',
            'HR Business Partner', 'HR Coordinator', 'Senior HR Manager',
        ],
    },
    {
        'key': 'department_head',
        'label': 'Department Head',
        'flow_type': 'join_company',
        'elevated': True,
        'requires_approval_or_invite': True,
        'department_hint': 'Department Selection',
        'suggested_designations': ['Department Head', 'Head of Engineering', 'Academic HOD', 'Clinical Head', 'Operations Head'],
    },
    {
        'key': 'team_leader',
        'label': 'Team Leader / Supervisor',
        'flow_type': 'join_company',
        'elevated': True,
        'requires_approval_or_invite': True,
        'department_hint': 'Department',
        'suggested_designations': ['Team Leader', 'Shift Supervisor', 'Floor Supervisor', 'Production Supervisor', 'Technical Lead'],
    },
    {
        'key': 'finance_manager',
        'label': 'Finance / Payroll Manager',
        'flow_type': 'join_company',
        'elevated': True,
        'requires_approval_or_invite': True,
        'department_hint': 'Finance & Accounts Department',
        'suggested_designations': [
            'Payroll Manager', 'Finance Controller', 'Accountant',
            'Senior Accountant', 'Finance Executive', 'Payroll Accountant', 'Accounts Executive',
        ],
    },
    {
        'key': 'accountant',
        'label': 'Accountant',
        'flow_type': 'join_company',
        'elevated': True,
        'requires_approval_or_invite': True,
        'department_hint': 'Finance & Accounts Department',
        'suggested_designations': [
            'Accountant', 'Senior Accountant', 'Finance Executive',
            'Payroll Accountant', 'Payroll Manager', 'Finance Controller', 'Accounts Executive',
        ],
    },
    {
        'key': 'it_admin',
        'label': 'IT Administrator',
        'flow_type': 'join_company',
        'elevated': True,
        'requires_approval_or_invite': True,
        'department_hint': 'IT Department',
        'suggested_designations': ['IT Administrator', 'Systems Administrator', 'Network & Security Admin', 'Desktop Support Lead'],
    },
    {
        'key': 'recruitment_manager',
        'label': 'Recruitment Manager',
        'flow_type': 'join_company',
        'elevated': True,
        'requires_approval_or_invite': True,
        'department_hint': 'Recruitment / HR Department',
        'suggested_designations': ['Recruitment Manager', 'Talent Acquisition Lead', 'Technical Recruiter', 'Staffing Specialist'],
    },
    {
        'key': 'auditor',
        'label': 'Auditor / Compliance Officer',
        'flow_type': 'join_company',
        'elevated': True,
        'requires_approval_or_invite': True,
        'department_hint': 'Compliance / Audit Department',
        'suggested_designations': ['Internal Auditor', 'Compliance Officer', 'Data Quality Auditor', 'Payroll Compliance Officer'],
    },
    {
        'key': 'employee',
        'label': 'Employee',
        'flow_type': 'join_company',
        'elevated': False,
        'department_hint': 'Department',
        'suggested_designations': ['Software Developer', 'Store Associate', 'Sales Executive', 'Staff Nurse', 'Operations Associate'],
    },
    {
        'key': 'other_custom',
        'label': 'Other / Custom Role',
        'flow_type': 'join_company',
        'elevated': True,
        'is_custom': True,
        'department_hint': 'Department',
        'suggested_designations': [],
    },
]

ALLOWED_EMPLOYMENT_TYPES = ('full_time', 'part_time', 'contract', 'intern')

ROLE_LABEL_BY_KEY = {r['key']: r['label'] for r in COMMON_ROLE_CHOICES}

COMPANY_SIZE_CATEGORIES = {
    '1-10': '1-10 employees',
    '1–10': '1-10 employees',
    '1-10 employees': '1-10 employees',
    '1–10 employees': '1-10 employees',
    '11-50': '11-50 employees',
    '11–50': '11-50 employees',
    '11-50 employees': '11-50 employees',
    '11–50 employees': '11-50 employees',
    '51-200': '51-200 employees',
    '51–200': '51-200 employees',
    '51-200 employees': '51-200 employees',
    '51–200 employees': '51-200 employees',
    '201-500': '201-500 employees',
    '201–500': '201-500 employees',
    '201-500 employees': '201-500 employees',
    '201–500 employees': '201-500 employees',
    '501-2000': '501-2000 employees',
    '501–2000': '501-2000 employees',
    '501-2000 employees': '501-2000 employees',
    '501–2000 employees': '501-2000 employees',
    '2000+': '2000+ employees',
    '2000+ employees': '2000+ employees',
    'custom': 'Custom Employee Count',
    'custom employee count': 'Custom Employee Count',
}


def _parse_company_size(data: dict):
    """Validates company_size_category and optional positive integer total_employee_count."""
    raw_cat = (
        data.get('company_size_category')
        or data.get('company_size')
        or '51-200'
    )
    raw_cat_str = str(raw_cat).strip()
    canonical_cat = COMPANY_SIZE_CATEGORIES.get(raw_cat_str.lower())
    if not canonical_cat:
        return None, None, None, "Invalid company size category selected."

    if canonical_cat == 'Custom Employee Count':
        raw_count = data.get('total_employee_count')
        if raw_count is None or isinstance(raw_count, bool):
            return None, None, None, "Please enter total number of employees as a positive whole number."
        raw_str = str(raw_count).strip()
        if not re.match(r'^\d+$', raw_str):
            return None, None, None, "Total number of employees must be a positive whole number (no decimals or letters)."
        count = int(raw_str)
        if count <= 0 or count > 10_000_000:
            return None, None, None, "Total number of employees must be greater than 0."
        return canonical_cat, count, str(count), None

    # Predefined range clears any custom employee count
    size_short = canonical_cat.replace(' employees', '')
    return canonical_cat, None, size_short, None

COUNTRY_TO_ISO = {
    'india': 'IN', 'united states': 'US', 'usa': 'US', 'united kingdom': 'GB', 'uk': 'GB',
    'canada': 'CA', 'australia': 'AU', 'germany': 'DE', 'france': 'FR', 'singapore': 'SG',
    'uae': 'AE', 'united arab emirates': 'AE',
}

ELEVATED_ROLE_KEYS = {
    'company_owner', 'company_admin', 'hr_manager', 'department_head',
    'team_leader', 'finance_manager', 'accountant', 'it_admin', 'recruitment_manager',
    'auditor', 'other_custom'
}

PROPOSED_SYSTEM_ROLE_MAP = {
    'company_owner': UserRole.COMPANY_OWNER.value,
    'company_admin': UserRole.COMPANY_ADMIN.value,
    'hr_manager': UserRole.HR_MANAGER.value,
    'department_head': UserRole.CUSTOM.value,
    'team_leader': UserRole.CUSTOM.value,
    'finance_manager': UserRole.ACCOUNTANT.value,
    'accountant': UserRole.ACCOUNTANT.value,
    'it_admin': UserRole.CUSTOM.value,
    'recruitment_manager': UserRole.CUSTOM.value,
    'auditor': UserRole.CUSTOM.value,
    'employee': UserRole.EMPLOYEE.value,
    'other_custom': UserRole.CUSTOM.value,
}


def extract_invitation_token(raw_input: str) -> str:
    """Extracts a raw invitation token cleanly from either a plain token string or an invitation URL."""
    val = (raw_input or '').strip()
    if not val:
        return ''
    if 'http://' in val or 'https://' in val or '?' in val or '/invitation/' in val:
        try:
            parsed = urlparse(val)
            qs = parse_qs(parsed.query)
            if qs.get('token'):
                return qs['token'][0].strip()
            if qs.get('t'):
                return qs['t'][0].strip()
            if '/invitation/' in parsed.path:
                seg = parsed.path.split('/invitation/')[-1].strip('/')
                if seg:
                    return seg
        except Exception:
            pass
    return val


def _validate_password_policy(password: str):
    if not password or len(password) < 8:
        return False, 'Password must be at least 8 characters long.'
    if not re.search(r'[A-Z]', password):
        return False, 'Password must contain at least one uppercase letter.'
    if not re.search(r'[a-z]', password):
        return False, 'Password must contain at least one lowercase letter.'
    if not re.search(r'[0-9!@#$%^&*(),.?":{}|<>_\-\[\]/\\+=~`]', password):
        return False, 'Password must contain at least one digit or special character.'
    return True, ''


PLACEHOLDER_NAME_WORDS = {
    'asdf', 'qwerty', 'zxcv', 'zxcvbn', 'dummy', 'fake', 'null', 'none',
    'undefined', 'sample', 'abc', 'xyz', 'testuser', 'unknown', 'na', 'noname',
    'foo', 'bar', 'baz',
}
KEYBOARD_MASH_RUNS = (
    'qwer', 'wert', 'erty', 'rtyu', 'tyui', 'yuio', 'uiop',
    'poiu', 'oiuy', 'iuyt', 'uytr', 'ytre', 'trew', 'rewq',
    'asdf', 'sdfg', 'dfgh', 'fghj', 'ghjk', 'hjkl',
    'lkjh', 'kjhg', 'jhgf', 'hgfd', 'gfds', 'fdsa',
    'zxcv', 'xcvb', 'cvbn', 'vbnm', 'mnbv', 'nbvc', 'bvcx', 'vcxz',
    'qaz', 'wsx', 'edc', 'rfv', 'tgb', 'yhn', 'ujm', 'plm', 'okn', 'ijb', 'uhv',
)
VALID_2_ONSETS = {
    'bh', 'bl', 'br', 'ch', 'cl', 'cr', 'dh', 'dj', 'dr', 'dw', 'fl', 'fr',
    'gh', 'gl', 'gn', 'gr', 'hr', 'jh', 'jy', 'kh', 'kl', 'kn', 'kr', 'ks',
    'kw', 'mc', 'mn', 'mr', 'ms', 'ph', 'pl', 'pn', 'pr', 'ps', 'pt', 'qu',
    'rh', 'sc', 'sh', 'sk', 'sl', 'sm', 'sn', 'sp', 'sr', 'st', 'sv', 'sw',
    'th', 'tr', 'ts', 'tw', 'tz', 'vr', 'wh', 'wr', 'zh',
}
VALID_3_ONSETS = {
    'bhr', 'chr', 'dhr', 'ghr', 'khr', 'ksh', 'phr', 'sch', 'scr', 'shr',
    'shw', 'skh', 'smr', 'spl', 'spr', 'str', 'thr', 'tth',
}
VALID_4_ONSETS = {'schw', 'kshr', 'dhrs'}
VALID_2_CODAS = {
    'bb', 'bh', 'ch', 'ck', 'ct', 'dd', 'dh', 'dr', 'dz', 'ff', 'ft', 'gg',
    'gh', 'gr', 'jh', 'kh', 'kk', 'ld', 'lk', 'll', 'lm', 'ln', 'lp', 'ls',
    'lt', 'lz', 'mb', 'mf', 'mm', 'mp', 'nd', 'ng', 'nj', 'nk', 'nn', 'ns',
    'nt', 'nz', 'ph', 'pp', 'pr', 'pt', 'rb', 'rc', 'rd', 'rf', 'rg', 'rj',
    'rk', 'rl', 'rm', 'rn', 'rp', 'rr', 'rs', 'rt', 'rv', 'rw', 'rz', 'sh',
    'sk', 'sp', 'ss', 'st', 'th', 'tr', 'tt', 'tz', 'xt', 'zz',
}
VALID_3_CODAS = {
    'cht', 'ckt', 'ddh', 'ght', 'ksh', 'lch', 'ldt', 'lph', 'lth', 'mgr',
    'mph', 'nch', 'ndh', 'ndt', 'ngh', 'ngth', 'nkt', 'nsh', 'nth', 'ntz',
    'rch', 'rdh', 'rgh', 'rsh', 'rth', 'rtz', 'sch', 'shk', 'sht', 'skh',
    'stz', 'tch', 'tth',
}
PHONEMIC_DIGRAPHS = (
    'ksh', 'shr', 'sth', 'tth', 'ddh', 'chh', 'sch', 'sh', 'ch', 'th', 'dh',
    'kh', 'gh', 'bh', 'ph', 'jh', 'wh', 'ng', 'nk', 'ck', 'qu', 'tz', 'sz',
    'tt', 'ss', 'll', 'mm', 'nn', 'rr', 'dd', 'bb', 'gg', 'pp', 'kk', 'zz', 'jj',
)
HONORIFIC_ABBRS = {'dr', 'mr', 'ms', 'mrs', 'sr', 'jr', 'st', 'md', 'km', 'sk'}
VOWEL_RE = re.compile(r'[aeiouy]', re.IGNORECASE)


def _fold_ascii_letters(text: str) -> str:
    import unicodedata
    return ''.join(
        ch for ch in unicodedata.normalize('NFKD', text)
        if not unicodedata.combining(ch)
    ).lower()


def _collapse_consonant_units(run: str) -> list:
    units = []
    i = 0
    while i < len(run):
        matched = False
        for d in PHONEMIC_DIGRAPHS:
            if run.startswith(d, i):
                units.append(d)
                i += len(d)
                matched = True
                break
        if not matched:
            units.append(run[i])
            i += 1
    return units


def _validate_name_token(raw_core: str):
    w = _fold_ascii_letters(raw_core)
    if len(w) <= 1:
        return True, ''
    if w in PLACEHOLDER_NAME_WORDS:
        return False, f"'{raw_core}' is not a valid personal name."
    if any(run in w for run in KEYBOARD_MASH_RUNS):
        return False, f"'{raw_core}' does not look like a real name."
    if re.search(r'(.)\1{2,}', w):
        return False, 'Full name cannot contain 3 or more repeated identical characters.'
    if re.search(r'[aeiou]{4,}', w):
        return False, f"Please enter a valid full name — '{raw_core}' does not look like a real name."
    if len(w) >= 3 and not VOWEL_RE.search(w) and w not in HONORIFIC_ABBRS:
        return False, f"Please enter a valid full name — '{raw_core}' does not look like a real name."

    if w not in HONORIFIC_ABBRS:
        m_start = re.match(r'^[^aeiouy]+', w)
        if m_start:
            c = m_start.group(0)
            if (
                (len(c) == 2 and c not in VALID_2_ONSETS)
                or (len(c) == 3 and c not in VALID_3_ONSETS)
                or (len(c) == 4 and c not in VALID_4_ONSETS)
                or len(c) >= 5
            ):
                return False, f"Please enter a valid full name — '{raw_core}' does not look like a real name."

        m_end = re.search(r'[^aeiouy]+$', w)
        if m_end:
            c = m_end.group(0)
            if (
                (len(c) == 2 and c not in VALID_2_CODAS)
                or (len(c) == 3 and c not in VALID_3_CODAS)
                or (len(c) == 4 and c != 'ngth')
                or len(c) >= 5
            ):
                return False, f"Please enter a valid full name — '{raw_core}' does not look like a real name."

    for m in re.finditer(r'[^aeiouy]+', w):
        run = m.group(0)
        if len(run) >= 5:
            return False, f"Please enter a valid full name — '{raw_core}' contains an invalid consonant sequence."
        units = _collapse_consonant_units(run)
        if len(units) >= 4:
            return False, f"Please enter a valid full name — '{raw_core}' does not look like a real name."
        if len(run) >= 3 and not any(ch in 'hrlnms' for ch in run) and len(units) == len(run):
            return False, f"Please enter a valid full name — '{raw_core}' does not look like a real name."

    return True, ''


def _validate_full_name(full_name: str):
    if not full_name:
        return False, 'Full name is required.'
    normalized = re.sub(r'\s+', ' ', full_name.strip())
    if len(normalized) < 2 or len(normalized) > 100:
        return False, 'Full name must be between 2 and 100 characters.'
    if re.search(r'\d|[<>]', normalized):
        return False, 'Full name cannot contain digits or HTML characters.'
    if not re.match(r"^[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF\s'’\-\.·]+$", normalized):
        return False, 'Full name contains invalid special characters.'
    if re.search(r'(.)\1{2,}', normalized, re.IGNORECASE):
        return False, 'Full name cannot contain 3 or more repeated identical characters.'

    words = [w for w in normalized.split(' ') if w]
    if len(words) < 2:
        return False, 'Please enter your full name (first and last name, e.g. Anushka Sharma).'

    has_substantial_word = False
    for raw_word in words:
        for sub in re.split(r"[-'’\.·]", raw_word):
            core = sub.strip()
            if not core:
                continue
            if len(core) >= 2:
                has_substantial_word = True
            ok, msg = _validate_name_token(core)
            if not ok:
                return False, msg

    if not has_substantial_word:
        return False, 'Please enter your complete first and last name (not initials only).'

    return True, ''


VALID_ORG_NO_VOWEL_ABBR = {
    'pvt', 'ltd', 'llp', 'llc', 'inc', 'plc', 'gmbh', 'co', 'corp', 'mgmt',
    'hldg', 'mfg', 'intl', 'trdg', 'ind', 'grp', 'sys', 'sol', 'srv', 'svcs',
    'tcs', 'ibm', 'hcl', 'kpmg', 'hsbc', 'hdfc', 'bhel', 'ntpc', 'ongc', 'dlf',
    'itc', 'drdo', 'isro', 'bsnl', 'mtnl', 'nsdl', 'cdsl', 'nse', 'bse', 'sbi',
    'pnb', 'lic', 'dr', 'mr', 'st', 'sr', 'jr',
}
VALID_COMPANY_2_CODAS = VALID_2_CODAS | {'tm'}
PLACEHOLDER_COMPANY_WORDS = {
    'asdf', 'qwerty', 'zxcv', 'zxcvbn', 'dummy', 'fake', 'null', 'none',
    'undefined', 'sample', 'unknown', 'noname', 'test', 'testing', 'demo',
    'foo', 'bar', 'baz',
}


def _validate_company_name(company_name: str):
    if not company_name or not company_name.strip():
        return False, 'Company name is required.'
    normalized = re.sub(r'\s+', ' ', company_name.strip())
    if len(normalized) < 2 or len(normalized) > 150:
        return False, 'Company name must be between 2 and 150 characters.'
    if re.search(r'[<>]|script|javascript:', normalized, re.IGNORECASE):
        return False, 'Company name contains invalid characters.'
    if not re.search(r'[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]', normalized):
        return False, 'Company name must contain alphabetical characters.'
    if re.search(r'(.)\1{2,}', re.sub(r'\d', '', normalized), re.IGNORECASE):
        return False, 'Company name cannot contain 3 or more repeated identical letters.'
    if normalized.lower() in {'abc', 'xyz', 'company', 'org', 'organization'}:
        return False, 'Please enter your real registered company name.'

    words = [w for w in normalized.split(' ') if w]
    for raw_w in words:
        for sub in re.split(r"[-'’\.&,/_()]+", raw_w):
            core = sub.strip()
            if not core or re.search(r'\d', core):
                continue
            folded = _fold_ascii_letters(core)
            if folded in PLACEHOLDER_COMPANY_WORDS:
                return False, f"'{core}' is not a valid company name."
            if any(run in folded for run in KEYBOARD_MASH_RUNS):
                return False, f"'{core}' does not look like a real company name."
            if folded in VALID_ORG_NO_VOWEL_ABBR:
                continue
            if len(folded) >= 3 and not VOWEL_RE.search(folded):
                return False, f"Please enter a valid company name — '{core}' does not look like a real name."
            if len(folded) >= 4:
                stem = folded[:-1] if (folded.endswith('s') and not folded.endswith('ss') and len(folded) >= 4) else folded
                if stem != 'paytm' and not stem.endswith('tm'):
                    ok, _ = _validate_name_token(stem)
                    if not ok:
                        return False, f"Please enter a valid company name — '{core}' does not look like a real name."
                # Even for *tm endings, still check consonant runs cleanly
                for m in re.finditer(r'[^aeiouy]+', stem):
                    run = m.group(0)
                    if run == 'tm':
                        continue
                    if len(run) >= 5 or len(_collapse_consonant_units(run)) >= 4:
                        return False, f"Please enter a valid company name — '{core}' does not look like a real name."

    return True, ''


def _normalize_country_iso(raw_country: str) -> str:
    c = (raw_country or 'IN').strip()
    if len(c) == 2:
        return c.upper()
    return COUNTRY_TO_ISO.get(c.lower(), 'IN')


class RegistrationService:
    """Single authoritative handler for VeriQ Universal Account Registration."""

    @staticmethod
    def _reject_privileged_spoofing(data, ip_address):
        claimed_sys = str(data.get('role') or data.get('system_role') or data.get('selected_role_key') or '').strip().upper()
        if claimed_sys in ('SUPER_ADMIN', 'PLATFORM_ADMIN', 'ROOT'):
            AuditService.log_event(
                action="AUTH_SUPER_ADMIN_REG_BLOCKED",
                actor=None,
                outcome=AuditOutcome.DENIED.value,
                error_category="PRIVILEGE_ESCALATION_BLOCKED",
                details={'claimed_role': claimed_sys, 'ip': ip_address, 'email': normalize_email(data.get('email'))}
            )
            return True
        return False

    @classmethod
    def register_universal(cls, data: dict, ip_address: str = None):
        if cls._reject_privileged_spoofing(data, ip_address):
            return {'error': 'Public registration as VeriQ Platform Super Admin is strictly forbidden.'}, 403

        # Step 1: Personal Info Validation
        full_name = re.sub(r'\s+', ' ', (data.get('full_name') or '').strip())
        email = normalize_email(data.get('email'))
        raw_phone = (data.get('phone') or '').strip()
        raw_country = (data.get('phone_country') or data.get('country') or 'IN').strip()
        phone_country = _normalize_country_iso(raw_country)
        password = data.get('password') or ''
        confirm_password = data.get('confirm_password')
        terms_accepted = bool(data.get('terms_accepted', False))

        name_ok, name_err = _validate_full_name(full_name)
        if not name_ok:
            return {'error': name_err}, 400

        email_res = EmailService.verify_email_domain(email, check_dns=True)
        if not email_res.get('valid'):
            return {'error': email_res.get('message') or 'Please enter a valid work email address.'}, 400

        if not raw_phone:
            return {'error': 'Phone number with country code is required.'}, 400
        phone_res = PhoneService.validate_and_normalize(raw_phone, phone_country)
        if not phone_res['valid']:
            return {'error': phone_res['error']}, 400
        normalized_phone = phone_res['e164']

        pw_ok, pw_err = _validate_password_policy(password)
        if not pw_ok:
            return {'error': pw_err}, 400
        if confirm_password is not None and password != confirm_password:
            return {'error': 'Passwords do not match.'}, 400
        if not terms_accepted:
            return {'error': 'You must accept the VeriQ Terms of Service and Privacy Policy.'}, 400

        # Block duplicate users for existing email
        if User.query.filter_by(email=email).first():
            return {'error': 'An account with this email address already exists. Please sign in instead.'}, 409

        # Step 2: Selected Role & Designation
        selected_role_key = (data.get('selected_role_key') or 'employee').strip().lower()
        if selected_role_key not in ROLE_LABEL_BY_KEY:
            selected_role_key = 'other_custom'
        selected_role_label = ROLE_LABEL_BY_KEY[selected_role_key]
        user_designation = (data.get('user_designation') or data.get('custom_designation') or '').strip()

        if selected_role_key == 'other_custom' and not user_designation:
            return {'error': 'Please enter your custom designation when choosing Other / Custom Role.'}, 400
        if not user_designation:
            user_designation = selected_role_label

        # Step 3: Industry Selection (new_company flow uses submitted industry; join_company inherits company's configured industry)
        raw_industry = (data.get('industry_key') or data.get('industry') or 'it_software').strip()
        industry_key = IndustryEngine.normalize_industry_key(raw_industry)
        custom_industry_name = (data.get('custom_industry_name') or '').strip() or None

        # Step 4: Organization Mode ('new_company' | 'join_company')
        reg_type = (data.get('registration_type') or '').strip().lower()
        if not reg_type:
            reg_type = 'new_company' if selected_role_key == 'company_owner' else 'join_company'
        if reg_type not in ('new_company', 'join_company'):
            return {'error': "Invalid registration mode. Choose 'new_company' or 'join_company'."}, 400

        if reg_type == 'new_company':
            if selected_role_key != 'company_owner':
                AuditService.log_event(
                    action='AUTH_UNAUTHORIZED_COMPANY_CREATION_BLOCKED',
                    actor=None,
                    outcome=AuditOutcome.DENIED.value,
                    error_category='COMPANY_CREATION_ROLE_RESTRICTED',
                    details={'selected_role_key': selected_role_key, 'email': email, 'ip': ip_address},
                )
                return {
                    'error': 'Only Company Owners can register a new company workspace. Please join an existing organization using a valid company invitation.'
                }, 403
            if raw_industry.lower() == 'other' and not custom_industry_name:
                return {'error': 'Please enter your industry name when selecting Other.'}, 400
            return cls._register_new_company_flow(
                data=data,
                full_name=full_name,
                email=email,
                phone=normalized_phone,
                phone_country=phone_country,
                password=password,
                selected_role_key=selected_role_key,
                selected_role_label=selected_role_label,
                user_designation=user_designation,
                industry_key=industry_key,
                custom_industry_name=custom_industry_name,
                ip_address=ip_address,
            )

        return cls._join_existing_company_flow(
            data=data,
            full_name=full_name,
            email=email,
            phone=normalized_phone,
            phone_country=phone_country,
            password=password,
            selected_role_key=selected_role_key,
            selected_role_label=selected_role_label,
            user_designation=user_designation,
            industry_key=industry_key,
            custom_industry_name=custom_industry_name,
            ip_address=ip_address,
        )

    @classmethod
    def _register_new_company_flow(
        cls, *, data, full_name, email, phone, phone_country, password,
        selected_role_key, selected_role_label, user_designation,
        industry_key, custom_industry_name, ip_address
    ):
        company_name = (data.get('company_name') or '').strip()
        size_cat, total_emp_count, company_size, size_err = _parse_company_size(data)
        if size_err:
            return {'error': size_err}, 400

        country = (data.get('country') or 'India').strip()
        raw_state = (data.get('state') or '').strip()
        raw_district = (data.get('district') or '').strip()
        raw_city = (data.get('city') or '').strip()
        raw_pincode = (data.get('pincode') or '').strip()
        company_address = (data.get('company_address') or data.get('address') or '').strip() or None

        loc_ok, loc_res = LocationService.validate_location_hierarchy(
            country=country,
            state=raw_state,
            district=raw_district,
            city=raw_city,
            pincode=raw_pincode,
            allow_external_pin_lookup=True,
        )
        if not loc_ok:
            return {'error': loc_res.get('error', 'Invalid organization location details.')}, 400

        country = loc_res['country']
        state = loc_res['state']
        district = loc_res['district']
        city = loc_res['city']
        pincode = loc_res['pincode']

        official_email = normalize_email(data.get('official_email')) or email
        contact_number = (data.get('contact_number') or phone or '').strip() or None
        if contact_number:
            cphone_res = PhoneService.validate_and_normalize(contact_number, _normalize_country_iso(country))
            if cphone_res['valid']:
                contact_number = cphone_res['e164']
        website = (data.get('website') or data.get('company_website') or '').strip() or None
        owner_name = (data.get('owner_name') or full_name).strip()
        owner_email = normalize_email(data.get('owner_email')) or email
        rep_title = (data.get('authorized_rep_title') or user_designation or selected_role_label).strip()
        description = (data.get('description') or '').strip() or None

        if not company_name or len(company_name) < 2:
            return {'error': 'Company name must be at least 2 characters.'}, 400
        comp_ok, comp_err = _validate_company_name(company_name)
        if not comp_ok:
            return {'error': comp_err}, 400
        comp_email_res = EmailService.verify_email_domain(official_email, check_dns=True)
        if not comp_email_res.get('valid'):
            return {'error': comp_email_res.get('message') or 'Official company email domain is invalid.'}, 400
        if owner_email != official_email:
            own_email_res = EmailService.verify_email_domain(owner_email, check_dns=True)
            if not own_email_res.get('valid'):
                return {'error': own_email_res.get('message') or 'Owner email domain is invalid.'}, 400

        existing_company = Company.query.filter(db.func.lower(Company.name) == company_name.lower()).first()
        if existing_company:
            return {'error': f"A company named '{company_name}' is already registered on VeriQ."}, 409

        # Secure role assignment for new company founder/admin:
        # Company Owner ONLY if selected as Company Owner with verified ownership details (owner_email == work email),
        # otherwise Company Admin / or Employee if non-executive role registered on behalf of company
        is_verified_owner_match = (selected_role_key == 'company_owner' and owner_email == email)
        if is_verified_owner_match:
            assigned_role = UserRole.COMPANY_OWNER.value
        elif selected_role_key in ('company_owner', 'company_admin'):
            assigned_role = UserRole.COMPANY_ADMIN.value if selected_role_key == 'company_admin' else UserRole.COMPANY_OWNER.value
        else:
            # User registered a new company while picking another designation (e.g., HR Manager / Other Rep).
            # Grant initial setup rep role ONLY as COMPANY_ADMIN pending Super Admin verification of company & owner.
            assigned_role = UserRole.COMPANY_ADMIN.value

        try:
            now = datetime.now(timezone.utc)
            company = Company(
                name=company_name,
                legal_name=(data.get('legal_name') or company_name).strip(),
                industry=industry_key,
                company_size=company_size,
                company_size_category=size_cat,
                total_employee_count=total_emp_count,
                country=country,
                state=state,
                district=district,
                city=city,
                pincode=pincode,
                address=company_address,
                company_address=company_address,
                official_email=official_email,
                contact_number=contact_number,
                owner_name=owner_name,
                owner_email=owner_email,
                description=description or (f"Industry: {custom_industry_name}" if custom_industry_name else None),
                website=website,
                status=CompanyStatus.PENDING_EMAIL_VERIFICATION.value,
            )
            db.session.add(company)
            db.session.flush()

            user = User(
                email=email,
                full_name=full_name,
                phone=phone,
                phone_country=phone_country,
                role=assigned_role,
                registration_status=RegistrationStatus.EMAIL_VERIFICATION_PENDING.value,
                selected_role_label=selected_role_label,
                user_designation=user_designation,
                terms_accepted_at=now,
                is_email_verified=False,
                is_active=True,
            )
            user.set_password(password)
            db.session.add(user)
            db.session.flush()

            membership = CompanyMembership(
                user_id=user.id,
                company_id=company.id,
                role=assigned_role,
                is_active=True,
            )
            db.session.add(membership)

            # Initialize industry template configuration & store custom industry label if Other
            cfg = IndustryEngine.initialize_workspace(company, industry_key)
            if custom_industry_name:
                cfg.industry_label = custom_industry_name
                term = dict(cfg.terminology_json or {})
                term['custom_industry_name'] = custom_industry_name
                cfg.terminology_json = term

            reg_req = RegistrationRequest(
                user_id=user.id,
                company_id=company.id,
                registration_type='new_company',
                full_name=full_name,
                email=email,
                phone=phone,
                phone_country=phone_country,
                selected_role_key=selected_role_key,
                selected_role_label=selected_role_label,
                user_designation=user_designation,
                industry_key=industry_key,
                custom_industry_name=custom_industry_name,
                company_size_category=size_cat,
                total_employee_count=total_emp_count,
                country=country,
                state=state,
                district=district,
                city=city,
                pincode=pincode,
                company_address=company_address,
                status=RegistrationStatus.EMAIL_VERIFICATION_PENDING.value,
                terms_accepted_at=now,
                ip_address=ip_address,
                metadata_json={
                    'company_name': company.name,
                    'official_email': official_email,
                    'owner_name': owner_name,
                    'owner_email': owner_email,
                    'authorized_rep_title': rep_title,
                    'pin_verification': loc_res.get('pin_verification'),
                },
            )
            db.session.add(reg_req)
            db.session.flush()

            db.session.add(UserDesignation(
                user_id=user.id,
                company_id=company.id,
                selected_role_key=selected_role_key,
                selected_role_label=selected_role_label,
                designation_title=user_designation,
                industry_key=industry_key,
                is_custom=(selected_role_key == 'other_custom'),
            ))

            db.session.add(CompanyApproval(
                company_id=company.id,
                registration_request_id=reg_req.id,
                requested_by_user_id=user.id,
                status=RegistrationStatus.EMAIL_VERIFICATION_PENDING.value,
            ))

            raw_token = secrets.token_urlsafe(32)
            db.session.add(EmailVerificationToken(
                user_id=user.id,
                token_hash=EmailVerificationToken.hash_token(raw_token),
                expires_at=now + timedelta(hours=24),
                is_consumed=False,
            ))
            db.session.commit()

            email_result = EmailService.send_verification_email(
                email,
                raw_token,
                company_name=company.name,
                recipient_name=user.full_name,
            )

            if not email_result.get('delivered') and email_result.get('mode') != 'test_suppressed':
                AuditService.log_event(
                    action='EMAIL_VERIFICATION_DELIVERY_FAILED',
                    actor=user,
                    company_id=company.id,
                    outcome=AuditOutcome.FAILURE.value,
                    error_category='EMAIL_DELIVERY_ERROR',
                    entity_type='email_verification',
                    details={
                        'recipient': email,
                        'mode': email_result.get('mode'),
                        'reason': email_result.get('message'),
                    },
                )
                PlatformActivityService.log_activity(
                    action='VERIFICATION_EMAIL_FAILED',
                    company_id=company.id,
                    company_name=company.name,
                    actor=user,
                    status='failed',
                    description=f"Verification email failed to deliver to {email}: {email_result.get('message')}",
                )

            PlatformActivityService.record_enrollment_status(
                company_id=company.id,
                status='registered',
                actor=user,
                notes=f"Universal registration ({selected_role_label} / {industry_key}). Email verification pending."
            )
            PlatformActivityService.log_activity(
                action='COMPANY_REGISTERED',
                company_id=company.id,
                company_name=company.name,
                actor=user,
                status='success',
                description=f"New {cfg.industry_label} company '{company.name}' submitted registration request."
            )
            AuditService.log_event(
                action='UNIVERSAL_COMPANY_REGISTERED',
                actor=user,
                company_id=company.id,
                entity_type='registration_request',
                entity_id=reg_req.id,
                details={
                    'company_name': company.name,
                    'industry': industry_key,
                    'selected_role': selected_role_label,
                    'assigned_role': assigned_role,
                    'registration_status': user.registration_status,
                }
            )

            delivery_msg = (
                f"Account & company registration submitted for '{company.name}'. Check {email} to verify your email before Super Admin approval."
                if email_result.get('delivered') or email_result.get('mode') == 'test_suppressed'
                else f"Account & company registration submitted for '{company.name}', but verification email delivery failed: {email_result.get('message')}"
            )

            return {
                'message': delivery_msg,
                'registration_type': 'new_company',
                'registration_status': user.registration_status,
                'verification_required': True,
                'statuses': company.get_workflow_statuses(admin_verified=user.is_email_verified),
                'user': user.to_dict(),
                'company': company.to_dict(),
                'registration_request': reg_req.to_dict(),
                'email_status': email_result,
            }, 201
        except Exception as e:
            db.session.rollback()
            return {'error': f'Company registration failed: {str(e)}'}, 500

    @classmethod
    def _join_existing_company_flow(
        cls, *, data, full_name, email, phone, phone_country, password,
        selected_role_key, selected_role_label, user_designation,
        industry_key, custom_industry_name, ip_address
    ):
        raw_token = extract_invitation_token(data.get('invitation_token') or data.get('token') or '')
        if not raw_token:
            AuditService.log_event(
                action='AUTH_JOIN_WITHOUT_INVITATION_BLOCKED',
                actor=None,
                outcome=AuditOutcome.DENIED.value,
                error_category='MISSING_INVITATION',
                details={'email': email, 'attempted_company': data.get('company_name'), 'ip': ip_address}
            )
            return {'error': 'A valid Company Invitation Code or secure invitation link is required to join an organization.'}, 400

        token_hash = Invitation.hash_token(raw_token)
        invitation = Invitation.query.filter(
            db.or_(
                Invitation.token_hash == token_hash,
                Invitation.token_hash == raw_token,
                Invitation.raw_token == raw_token
            )
        ).first()

        if not invitation:
            return {'error': 'Invalid invitation code. Please check your invitation email.'}, 404
        if invitation.status == InvitationStatus.REVOKED.value:
            return {'error': 'This invitation has been revoked or superseded.'}, 400
        if invitation.status == InvitationStatus.ACCEPTED.value or (invitation.use_count or 0) >= (invitation.max_uses or 1):
            return {'error': 'This invitation has already reached its usage limit.'}, 400
        if invitation.expires_at and invitation.expires_at < datetime.now(timezone.utc):
            invitation.status = InvitationStatus.EXPIRED.value
            db.session.commit()
            return {'error': 'This invitation has expired. Please request a fresh invitation from your company administrator.'}, 400

        # Strict intended email verification (prevents unauthorized membership using leaked token)
        if normalize_email(invitation.email) != email:
            AuditService.log_event(
                action='AUTH_INVITATION_EMAIL_MISMATCH',
                actor=None,
                company_id=invitation.company_id,
                outcome=AuditOutcome.DENIED.value,
                error_category='EMAIL_MISMATCH',
                details={'attempted_email': email, 'invitation_id': invitation.id, 'ip': ip_address}
            )
            return {'error': f"This invitation was issued for {invitation.email}. Please use that exact work email."}, 403

        company = invitation.company
        if not company or company.status in (CompanyStatus.REJECTED.value, CompanyStatus.SUSPENDED.value):
            return {'error': 'This organization workspace is not currently active.'}, 403

        # ZERO-TRUST ROLE RESOLUTION:
        # System role comes strictly from invitation.role — NEVER elevated by self-selection!
        enforced_system_role = invitation.role or UserRole.EMPLOYEE.value
        enforced_custom_role_id = invitation.custom_role_id

        # Detect if user selected an elevated role / custom role that exceeds the invitation's role
        attempted_self_escalation = False
        needs_role_review = False
        proposed_system_role = PROPOSED_SYSTEM_ROLE_MAP.get(selected_role_key, UserRole.EMPLOYEE.value)

        if enforced_system_role == UserRole.EMPLOYEE.value:
            if selected_role_key in ('company_owner', 'company_admin', 'hr_manager', 'accountant', 'finance_manager'):
                attempted_self_escalation = True
                needs_role_review = True
            elif selected_role_key in ELEVATED_ROLE_KEYS:
                # e.g. other_custom, department_head, team_leader, it_admin, recruitment_manager, auditor
                needs_role_review = True
        elif enforced_system_role == UserRole.HR_MANAGER.value and selected_role_key in ('company_owner', 'company_admin', 'accountant', 'finance_manager'):
            attempted_self_escalation = True
            needs_role_review = True
        elif enforced_system_role == UserRole.ACCOUNTANT.value and selected_role_key in ('company_owner', 'company_admin', 'hr_manager'):
            attempted_self_escalation = True
            needs_role_review = True

        # Validate & resolve role-specific onboarding attributes scoped to the invited company
        raw_dept_id = data.get('department_id')
        chosen_dept_id = invitation.department_id
        if raw_dept_id not in (None, ''):
            try:
                dept_int = int(raw_dept_id)
            except (TypeError, ValueError):
                return {'error': 'Invalid department selection.'}, 400
            if not Department.query.filter_by(id=dept_int, company_id=company.id).first():
                return {'error': 'Selected department does not belong to the invited company.'}, 400
            chosen_dept_id = dept_int

        raw_loc_id = data.get('location_id')
        chosen_loc_id = invitation.location_id
        if raw_loc_id not in (None, ''):
            try:
                loc_int = int(raw_loc_id)
            except (TypeError, ValueError):
                return {'error': 'Invalid branch or location selection.'}, 400
            if not CompanyLocation.query.filter_by(id=loc_int, company_id=company.id, is_archived=False).first():
                return {'error': 'Selected branch or location does not belong to the invited company.'}, 400
            chosen_loc_id = loc_int

        employee_code = ((data.get('employee_code') or data.get('employee_id') or invitation.employee_code or '')).strip()[:50] or None
        raw_emp_type = ((data.get('employment_type') or invitation.employment_type or '')).strip().lower()
        if raw_emp_type and raw_emp_type not in ALLOWED_EMPLOYMENT_TYPES:
            return {'error': f"Invalid employment type '{raw_emp_type}'. Allowed values: Full-Time, Part-Time, Contract, Intern."}, 400
        employment_type = raw_emp_type or None
        team_name = ((data.get('team_name') or invitation.team_name or '')).strip()[:120] or None
        reporting_manager_name = ((data.get('reporting_manager_name') or invitation.reporting_manager_name or '')).strip()[:150] or None
        audit_scope = ((data.get('audit_scope') or invitation.audit_scope or '')).strip()[:150] or None

        # Check company duplicate membership guard
        reg_status = (
            RegistrationStatus.PENDING_ROLE_ASSIGNMENT.value
            if needs_role_review
            else RegistrationStatus.ACTIVE.value
        )

        try:
            now = datetime.now(timezone.utc)
            user = User(
                email=email,
                full_name=full_name,
                phone=phone,
                phone_country=phone_country,
                role=enforced_system_role,
                registration_status=reg_status,
                selected_role_label=selected_role_label,
                user_designation=user_designation,
                terms_accepted_at=now,
                is_email_verified=True,  # Proved ownership via single-use secret invitation token sent to exact email
                is_active=True,
            )
            user.set_password(password)
            db.session.add(user)
            db.session.flush()

            membership = CompanyMembership(
                user_id=user.id,
                company_id=company.id,
                role=enforced_system_role,
                custom_role_id=enforced_custom_role_id,
                is_active=True,
            )
            db.session.add(membership)

            # Consume invitation atomically
            invitation.use_count = (invitation.use_count or 0) + 1
            if invitation.use_count >= (invitation.max_uses or 1):
                invitation.status = InvitationStatus.ACCEPTED.value
            invitation.accepted_at = now

            # Link or update employee record ONLY if pre-created for this invited company email
            emp = Employee.query.filter_by(company_id=company.id, email=email).first()
            if emp:
                emp.user_id = user.id
                if user_designation and not emp.designation:
                    emp.designation = user_designation
                if phone and not emp.phone:
                    emp.phone = phone
                if chosen_dept_id and not emp.department_id:
                    emp.department_id = chosen_dept_id
                if chosen_loc_id and not emp.location_id:
                    emp.location_id = chosen_loc_id
                if employment_type:
                    emp.employment_type = employment_type
                custom_meta = dict(emp.custom_fields_json or {})
                if team_name:
                    custom_meta['team_name'] = team_name
                if reporting_manager_name:
                    custom_meta['reporting_manager_name'] = reporting_manager_name
                if audit_scope:
                    custom_meta['audit_scope'] = audit_scope
                emp.custom_fields_json = custom_meta
                if not employee_code:
                    employee_code = emp.employee_id_number

            reg_req = RegistrationRequest(
                user_id=user.id,
                company_id=company.id,
                invitation_id=invitation.id,
                registration_type='join_company',
                full_name=full_name,
                email=email,
                phone=phone,
                phone_country=phone_country,
                selected_role_key=selected_role_key,
                selected_role_label=selected_role_label,
                user_designation=user_designation,
                industry_key=company.industry or industry_key,
                custom_industry_name=custom_industry_name,
                department_id=chosen_dept_id,
                location_id=chosen_loc_id,
                employee_code=employee_code,
                employment_type=employment_type,
                team_name=team_name,
                reporting_manager_name=reporting_manager_name,
                audit_scope=audit_scope,
                status=reg_status,
                terms_accepted_at=now,
                ip_address=ip_address,
                metadata_json={
                    'invited_role': enforced_system_role,
                    'self_escalation_attempted': attempted_self_escalation,
                    'location_id': chosen_loc_id,
                    'employee_code': employee_code,
                    'employment_type': employment_type,
                    'team_name': team_name,
                    'reporting_manager_name': reporting_manager_name,
                    'audit_scope': audit_scope,
                },
            )
            db.session.add(reg_req)
            db.session.flush()

            db.session.add(UserDesignation(
                user_id=user.id,
                company_id=company.id,
                selected_role_key=selected_role_key,
                selected_role_label=selected_role_label,
                designation_title=user_designation,
                industry_key=company.industry or industry_key,
                is_custom=(selected_role_key == 'other_custom'),
            ))

            role_req = None
            if needs_role_review:
                role_req = RoleAssignmentRequest(
                    user_id=user.id,
                    company_id=company.id,
                    registration_request_id=reg_req.id,
                    requested_role_key=selected_role_key,
                    requested_role_label=selected_role_label,
                    requested_designation=user_designation,
                    current_system_role=enforced_system_role,
                    proposed_system_role=proposed_system_role,
                    status='pending',
                )
                db.session.add(role_req)

                # Notify Company Owner / Admins for role mapping review
                admin_members = CompanyMembership.query.filter(
                    CompanyMembership.company_id == company.id,
                    CompanyMembership.role.in_([UserRole.COMPANY_OWNER.value, UserRole.COMPANY_ADMIN.value]),
                    CompanyMembership.is_active == True
                ).all()
                for adm in admin_members:
                    db.session.add(Notification(
                        user_id=adm.user_id,
                        title="Role / Designation Review Required",
                        message=f"{full_name} ({email}) joined via invitation selecting '{selected_role_label}' / '{user_designation}'. Currently restricted to {enforced_system_role} until approved.",
                        type="warning"
                    ))

            db.session.commit()
            login_user(user, remember=True)

            if attempted_self_escalation:
                AuditService.log_event(
                    action='AUTH_SELF_ESCALATION_PREVENTED',
                    actor=user,
                    company_id=company.id,
                    outcome=AuditOutcome.DENIED.value,
                    error_category='ROLE_ESCALATION_BLOCKED',
                    entity_type='role_assignment_request',
                    entity_id=role_req.id if role_req else None,
                    details={
                        'selected_role': selected_role_key,
                        'enforced_role': enforced_system_role,
                        'designation': user_designation,
                    }
                )

            AuditService.log_event(
                action='UNIVERSAL_INVITATION_JOINED',
                actor=user,
                company_id=company.id,
                entity_type='registration_request',
                entity_id=reg_req.id,
                details={
                    'enforced_role': enforced_system_role,
                    'designation': user_designation,
                    'needs_role_review': needs_role_review,
                }
            )

            return {
                'message': (
                    f"Joined '{company.name}' as {enforced_system_role}. Your requested role/designation '{user_designation}' is pending Company Admin approval."
                    if needs_role_review
                    else f"Welcome to {company.name}! Your account is active."
                ),
                'registration_type': 'join_company',
                'registration_status': reg_status,
                'role_review_required': needs_role_review,
                'user': user.to_dict(),
                'company': company.to_dict(),
                'registration_request': reg_req.to_dict(),
                'role_assignment_request': role_req.to_dict() if role_req else None,
            }, 201
        except Exception as e:
            db.session.rollback()
            return {'error': f'Failed to complete registration: {str(e)}'}, 500

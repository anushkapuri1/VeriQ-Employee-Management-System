// VeriQ Standardized Client-Side Validation Utilities
import { parsePhoneNumberFromString, getCountryCallingCode } from 'libphonenumber-js';

export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

/**
 * Validates Full Name:
 * - Mandatory, non-empty, non-whitespace
 * - Length between 2 and 100
 * - Rejects HTML / script injection
 * - Rejects names with numbers
 * - Supports international accented names, hyphens, apostrophes
 */
const PLACEHOLDER_NAME_WORDS = new Set([
  'asdf', 'qwerty', 'zxcv', 'zxcvbn', 'dummy', 'fake', 'null', 'none',
  'undefined', 'sample', 'abc', 'xyz', 'testuser', 'unknown', 'na', 'noname',
  'foo', 'bar', 'baz',
]);
const KEYBOARD_MASH_RUNS = [
  'qwer', 'wert', 'erty', 'rtyu', 'tyui', 'yuio', 'uiop',
  'poiu', 'oiuy', 'iuyt', 'uytr', 'ytre', 'trew', 'rewq',
  'asdf', 'sdfg', 'dfgh', 'fghj', 'ghjk', 'hjkl',
  'lkjh', 'kjhg', 'jhgf', 'hgfd', 'gfds', 'fdsa',
  'zxcv', 'xcvb', 'cvbn', 'vbnm', 'mnbv', 'nbvc', 'bvcx', 'vcxz',
  'qaz', 'wsx', 'edc', 'rfv', 'tgb', 'yhn', 'ujm', 'plm', 'okn', 'ijb', 'uhv',
];
const VALID_2_ONSETS = new Set([
  'bh', 'bl', 'br', 'ch', 'cl', 'cr', 'dh', 'dj', 'dr', 'dw', 'fl', 'fr',
  'gh', 'gl', 'gn', 'gr', 'hr', 'jh', 'jy', 'kh', 'kl', 'kn', 'kr', 'ks',
  'kw', 'mc', 'mn', 'mr', 'ms', 'ph', 'pl', 'pn', 'pr', 'ps', 'pt', 'qu',
  'rh', 'sc', 'sh', 'sk', 'sl', 'sm', 'sn', 'sp', 'sr', 'st', 'sv', 'sw',
  'th', 'tr', 'ts', 'tw', 'tz', 'vr', 'wh', 'wr', 'zh',
]);
const VALID_3_ONSETS = new Set([
  'bhr', 'chr', 'dhr', 'ghr', 'khr', 'ksh', 'phr', 'sch', 'scr', 'shr',
  'shw', 'skh', 'smr', 'spl', 'spr', 'str', 'thr', 'tth',
]);
const VALID_4_ONSETS = new Set(['schw', 'kshr', 'dhrs']);
const VALID_2_CODAS = new Set([
  'bb', 'bh', 'ch', 'ck', 'ct', 'dd', 'dh', 'dr', 'dz', 'ff', 'ft', 'gg',
  'gh', 'gr', 'jh', 'kh', 'kk', 'ld', 'lk', 'll', 'lm', 'ln', 'lp', 'ls',
  'lt', 'lz', 'mb', 'mf', 'mm', 'mp', 'nd', 'ng', 'nj', 'nk', 'nn', 'ns',
  'nt', 'nz', 'ph', 'pp', 'pr', 'pt', 'rb', 'rc', 'rd', 'rf', 'rg', 'rj',
  'rk', 'rl', 'rm', 'rn', 'rp', 'rr', 'rs', 'rt', 'rv', 'rw', 'rz', 'sh',
  'sk', 'sp', 'ss', 'st', 'th', 'tr', 'tt', 'tz', 'xt', 'zz',
]);
const VALID_3_CODAS = new Set([
  'cht', 'ckt', 'ddh', 'ght', 'ksh', 'lch', 'ldt', 'lph', 'lth', 'mgr',
  'mph', 'nch', 'ndh', 'ndt', 'ngh', 'ngth', 'nkt', 'nsh', 'nth', 'ntz',
  'rch', 'rdh', 'rgh', 'rsh', 'rth', 'rtz', 'sch', 'shk', 'sht', 'skh',
  'stz', 'tch', 'tth',
]);
const PHONEMIC_DIGRAPHS = [
  'ksh', 'shr', 'sth', 'tth', 'ddh', 'chh', 'sch', 'sh', 'ch', 'th', 'dh',
  'kh', 'gh', 'bh', 'ph', 'jh', 'wh', 'ng', 'nk', 'ck', 'qu', 'tz', 'sz',
  'tt', 'ss', 'll', 'mm', 'nn', 'rr', 'dd', 'bb', 'gg', 'pp', 'kk', 'zz', 'jj',
];
const HONORIFIC_ABBRS = new Set(['dr', 'mr', 'ms', 'mrs', 'sr', 'jr', 'st', 'md', 'km', 'sk']);
const VOWEL_RE = /[aeiouy]/i;

function foldAsciiLetters(text) {
  return text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function collapseConsonantUnits(run) {
  const units = [];
  let i = 0;
  while (i < run.length) {
    let matched = false;
    for (const d of PHONEMIC_DIGRAPHS) {
      if (run.startsWith(d, i)) {
        units.push(d);
        i += d.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      units.push(run[i]);
      i += 1;
    }
  }
  return units;
}

function validateNameToken(rawCore) {
  const w = foldAsciiLetters(rawCore);
  if (w.length <= 1) return { valid: true, message: '' };
  if (PLACEHOLDER_NAME_WORDS.has(w)) {
    return { valid: false, message: `'${rawCore}' is not a valid personal name` };
  }
  if (KEYBOARD_MASH_RUNS.some((run) => w.includes(run))) {
    return { valid: false, message: `'${rawCore}' does not look like a real name` };
  }
  if (/(.)\1{2,}/.test(w)) {
    return { valid: false, message: 'Full name cannot contain 3 or more repeated identical characters' };
  }
  if (/[aeiou]{4,}/.test(w)) {
    return { valid: false, message: `Please enter a valid full name — '${rawCore}' does not look like a real name` };
  }
  if (w.length >= 3 && !VOWEL_RE.test(w) && !HONORIFIC_ABBRS.has(w)) {
    return { valid: false, message: `Please enter a valid full name — '${rawCore}' does not look like a real name` };
  }

  if (!HONORIFIC_ABBRS.has(w)) {
    const startMatch = w.match(/^[^aeiouy]+/);
    if (startMatch) {
      const c = startMatch[0];
      if (
        (c.length === 2 && !VALID_2_ONSETS.has(c)) ||
        (c.length === 3 && !VALID_3_ONSETS.has(c)) ||
        (c.length === 4 && !VALID_4_ONSETS.has(c)) ||
        c.length >= 5
      ) {
        return { valid: false, message: `Please enter a valid full name — '${rawCore}' does not look like a real name` };
      }
    }

    const endMatch = w.match(/[^aeiouy]+$/);
    if (endMatch) {
      const c = endMatch[0];
      if (
        (c.length === 2 && !VALID_2_CODAS.has(c)) ||
        (c.length === 3 && !VALID_3_CODAS.has(c)) ||
        (c.length === 4 && c !== 'ngth') ||
        c.length >= 5
      ) {
        return { valid: false, message: `Please enter a valid full name — '${rawCore}' does not look like a real name` };
      }
    }
  }

  const runs = w.match(/[^aeiouy]+/g) || [];
  for (const run of runs) {
    if (run.length >= 5) {
      return { valid: false, message: `Please enter a valid full name — '${rawCore}' contains an invalid consonant sequence` };
    }
    const units = collapseConsonantUnits(run);
    if (units.length >= 4) {
      return { valid: false, message: `Please enter a valid full name — '${rawCore}' does not look like a real name` };
    }
    if (run.length >= 3 && !/[hrlnms]/.test(run) && units.length === run.length) {
      return { valid: false, message: `Please enter a valid full name — '${rawCore}' does not look like a real name` };
    }
  }

  return { valid: true, message: '' };
}

export const DISPOSABLE_OR_FAKE_DOMAINS = new Set([
  'mailinator.com', 'tempmail.com', 'guerrillamail.com', 'yopmail.com',
  '10minutemail.com', 'trashmail.com', 'throwawaymail.com', 'sharklasers.com',
  'getnada.com', 'temp-mail.org', 'dispostable.com', 'fakeinbox.com',
  'maildrop.cc', 'mintemail.com', 'example.com', 'example.org', 'example.net',
  'test.com', 'fake.com', 'invalid.com', 'localhost', 'domain.com', 'email.com',
]);

export function validateFullName(name) {
  if (!name || !name.trim()) {
    return { valid: false, incomplete: true, message: 'Full name is required' };
  }

  const raw = name.trim();
  if (/[<>]|(&lt;|&gt;|script|javascript:)/i.test(raw)) {
    return { valid: false, incomplete: false, message: 'Full name cannot contain HTML tags or script injection' };
  }

  const normalized = raw.replace(/\s+/g, ' ');

  if (normalized.length < 2) {
    return { valid: false, incomplete: true, message: 'Full name must be at least 2 characters' };
  }
  if (normalized.length > 100) {
    return { valid: false, incomplete: false, message: 'Full name cannot exceed 100 characters' };
  }

  if (/\d/.test(normalized)) {
    return { valid: false, incomplete: false, message: 'Full name cannot contain numbers' };
  }

  // Must have at least one alphabetical letter (including accented unicode letters)
  if (!/[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]/.test(normalized)) {
    return { valid: false, incomplete: false, message: 'Full name must contain alphabetical characters' };
  }

  // Allowed: letters, spaces, hyphens, apostrophes, dots
  const allowedPattern = /^[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF\s'’\-\.·]+$/;
  if (!allowedPattern.test(normalized)) {
    return { valid: false, incomplete: false, message: 'Full name contains invalid special characters' };
  }

  if (/(.)\1{2,}/i.test(normalized)) {
    return { valid: false, incomplete: false, message: 'Full name cannot contain 3 or more repeated identical characters' };
  }

  const words = normalized.split(' ').filter(Boolean);
  let hasSubstantialWord = false;

  for (const rawWord of words) {
    const parts = rawWord.split(/[-'’\.·]/);
    for (const part of parts) {
      const core = part.trim();
      if (!core) continue;
      if (core.length >= 2) {
        hasSubstantialWord = true;
      }
      const chk = validateNameToken(core);
      if (!chk.valid) {
        return { valid: false, incomplete: false, message: chk.message };
      }
    }
  }

  if (words.length < 2) {
    return {
      valid: false,
      incomplete: true,
      message: 'Please enter your full name (first and last name, e.g. Anushka Sharma)',
    };
  }

  if (!hasSubstantialWord) {
    return { valid: false, incomplete: false, message: 'Please enter your complete first and last name (not initials only)' };
  }

  return { valid: true, incomplete: false, message: '', normalized };
}

const VALID_ORG_NO_VOWEL_ABBR = new Set([
  'pvt', 'ltd', 'llp', 'llc', 'inc', 'plc', 'gmbh', 'co', 'corp', 'mgmt',
  'hldg', 'mfg', 'intl', 'trdg', 'ind', 'grp', 'sys', 'sol', 'srv', 'svcs',
  'tcs', 'ibm', 'hcl', 'kpmg', 'hsbc', 'hdfc', 'bhel', 'ntpc', 'ongc', 'dlf',
  'itc', 'drdo', 'isro', 'bsnl', 'mtnl', 'nsdl', 'cdsl', 'nse', 'bse', 'sbi',
  'pnb', 'lic', 'dr', 'mr', 'st', 'sr', 'jr',
]);
const PLACEHOLDER_COMPANY_WORDS = new Set([
  'asdf', 'qwerty', 'zxcv', 'zxcvbn', 'dummy', 'fake', 'null', 'none',
  'undefined', 'sample', 'unknown', 'noname', 'test', 'testing', 'demo',
  'foo', 'bar', 'baz',
]);

export function validateCompanyName(name) {
  if (!name || !name.trim()) {
    return { valid: false, incomplete: true, message: 'Company name is required' };
  }
  const raw = name.trim();
  if (/[<>]|(&lt;|&gt;|script|javascript:)/i.test(raw)) {
    return { valid: false, incomplete: false, message: 'Company name contains invalid characters' };
  }
  const normalized = raw.replace(/\s+/g, ' ');
  if (normalized.length < 2) {
    return { valid: false, incomplete: true, message: 'Company name must be at least 2 characters' };
  }
  if (normalized.length > 150) {
    return { valid: false, incomplete: false, message: 'Company name cannot exceed 150 characters' };
  }
  if (!/[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]/.test(normalized)) {
    return { valid: false, incomplete: false, message: 'Company name must contain alphabetical characters' };
  }
  const lettersOnly = normalized.replace(/\d/g, '');
  if (/(.)\1{2,}/i.test(lettersOnly)) {
    return { valid: false, incomplete: false, message: 'Company name cannot contain 3 or more repeated identical letters' };
  }
  if (['abc', 'xyz', 'company', 'org', 'organization'].includes(normalized.toLowerCase())) {
    return { valid: false, incomplete: false, message: 'Please enter your real registered company name' };
  }

  const words = normalized.split(' ').filter(Boolean);
  for (const rawW of words) {
    const subs = rawW.split(/[-'’\.&,/_()]+/);
    for (const sub of subs) {
      const core = sub.trim();
      if (!core || /\d/.test(core)) continue;
      const folded = foldAsciiLetters(core);
      if (PLACEHOLDER_COMPANY_WORDS.has(folded)) {
        return { valid: false, incomplete: false, message: `'${core}' is not a valid company name` };
      }
      if (KEYBOARD_MASH_RUNS.some((run) => folded.includes(run))) {
        return { valid: false, incomplete: false, message: `'${core}' does not look like a real company name` };
      }
      if (VALID_ORG_NO_VOWEL_ABBR.has(folded)) continue;
      if (folded.length >= 3 && !VOWEL_RE.test(folded)) {
        return {
          valid: false,
          incomplete: false,
          message: `Please enter a valid company name — '${core}' does not look like a real name`,
        };
      }
      if (folded.length >= 4) {
        const stem = folded.endsWith('s') && !folded.endsWith('ss') ? folded.slice(0, -1) : folded;
        if (!stem.endsWith('tm')) {
          const chk = validateNameToken(stem);
          if (!chk.valid) {
            return {
              valid: false,
              incomplete: false,
              message: `Please enter a valid company name — '${core}' does not look like a real name`,
            };
          }
        } else {
          const runs = stem.match(/[^aeiouy]+/g) || [];
          for (const run of runs) {
            if (run === 'tm') continue;
            if (run.length >= 5 || collapseConsonantUnits(run).length >= 4) {
              return {
                valid: false,
                incomplete: false,
                message: `Please enter a valid company name — '${core}' does not look like a real name`,
              };
            }
          }
        }
      }
    }
  }

  return { valid: true, incomplete: false, message: '', normalized };
}

/**
 * Validates Email Address:
 * - Syntax, length, dot/hyphen structure, disposable/fake domain check
 */
export function validateEmail(email) {
  if (!email || !email.trim()) {
    return { valid: false, message: 'Work email address is required' };
  }
  const clean = email.trim();
  if (clean.length > 255) {
    return { valid: false, message: 'Email address cannot exceed 255 characters' };
  }
  if (clean.length < 5 || !clean.includes('@')) {
    return { valid: false, message: 'Please enter a valid work email address' };
  }
  if (!EMAIL_REGEX.test(clean)) {
    return { valid: false, message: 'Please enter a valid work email address (e.g. name@company.com)' };
  }
  const lower = clean.toLowerCase();
  const [local, domain] = lower.split('@');
  if (local.includes('..') || domain.includes('..') || local.startsWith('.') || local.endsWith('.')) {
    return { valid: false, message: 'Email address contains invalid consecutive or leading/trailing dots' };
  }
  const domainLabels = domain.split('.');
  if (domainLabels.some((lbl) => !lbl || lbl.startsWith('-') || lbl.endsWith('-'))) {
    return { valid: false, message: `Invalid email domain format '${domain}'` };
  }
  if (DISPOSABLE_OR_FAKE_DOMAINS.has(domain)) {
    return { valid: false, message: `Disposable or placeholder domain '${domain}' is not allowed. Use your genuine work or personal email.` };
  }
  return { valid: true, message: '', normalized: lower, domain };
}

/**
 * Validates Password against Enterprise Policy:
 * - Min 8 characters
 * - Uppercase, lowercase, number or symbol
 */
export function validatePassword(password) {
  if (!password) {
    return { valid: false, message: 'Password is required' };
  }
  if (password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one uppercase letter' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one lowercase letter' };
  }
  if (!/[0-9!@#$%^&*(),.?":{}|<>_\-]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one number or symbol' };
  }
  return { valid: true, message: '' };
}

const DIAL_TO_ISO = {
  '+91': 'IN',
  '+1': 'US',
  '+44': 'GB',
  '+61': 'AU',
  '+49': 'DE',
  '+33': 'FR',
  '+81': 'JP',
  '+65': 'SG',
  '+971': 'AE',
};

const COUNTRY_MAX_NATIONAL_LENGTH = {
  IN: 10,
  US: 10,
  CA: 10,
  GB: 10,
  AU: 9,
  DE: 11,
  FR: 9,
  JP: 10,
  SG: 8,
  AE: 9,
  NL: 9,
  CH: 9,
  BR: 11,
  CN: 11,
  IE: 9,
  ES: 9,
  IT: 10,
  ZA: 9,
  MX: 10,
  SE: 9,
  NZ: 9,
  PH: 10,
  ID: 12,
  MY: 10,
  SA: 9,
  NG: 10,
  AR: 10,
  AT: 11,
  BE: 9,
  CL: 9,
  CO: 10,
  DK: 8,
  EG: 10,
  FI: 10,
  GR: 10,
  HK: 8,
  IL: 9,
  KE: 9,
  NO: 8,
  PL: 9,
  PT: 9,
  QA: 8,
  KR: 10,
  TW: 9,
  TH: 9,
  TR: 10,
  VN: 10,
};

export function getPhoneMaxLength(countryCode = 'IN') {
  const iso = String(countryCode || 'IN').toUpperCase();
  return COUNTRY_MAX_NATIONAL_LENGTH[iso] || 15;
}

/**
 * Validates Phone number using Google's libphonenumber-js:
 * - Rejects emails, alphabets, spaces, and special characters before parsing
 * - Rejects duplicate leading country codes
 * - Validates national numbering length and country rules
 */
export function validatePhone(phone, countryCodeOrDial = '+91', explicitCountryCode = '') {
  if (!phone || !String(phone).trim()) {
    return { valid: false, message: 'Phone number is required' };
  }

  const raw = String(phone);
  if (raw.includes('@')) {
    return { valid: false, message: 'Phone number cannot be an email address' };
  }
  if (/[a-zA-Z]/.test(raw)) {
    return { valid: false, message: 'Phone number must contain numeric digits only (alphabets are not allowed)' };
  }
  if (/\s/.test(raw)) {
    return { valid: false, message: 'Phone number cannot contain spaces' };
  }

  let iso = explicitCountryCode ? explicitCountryCode.toUpperCase() : '';
  if (!iso) {
    const arg = String(countryCodeOrDial || '').trim();
    if (/^[A-Za-z]{2}$/.test(arg)) {
      iso = arg.toUpperCase();
    } else {
      iso = DIAL_TO_ISO[arg] || 'IN';
    }
  }

  // Allow national digits only (or single leading + for non-registration callers passing full E.164)
  if (!/^\d+$/.test(raw) && !/^\+\d+$/.test(raw)) {
    return { valid: false, message: 'Phone number must contain numeric digits only (0–9)' };
  }

  const maxLen = getPhoneMaxLength(iso);
  if (!raw.startsWith('+')) {
    try {
      const dialDigits = getCountryCallingCode(iso);
      if (raw.startsWith(dialDigits) && raw.length > maxLen) {
        return {
          valid: false,
          message: `Do not enter the +${dialDigits} country code again — enter only your ${maxLen}-digit number`,
        };
      }
    } catch {
      // Ignore calling code lookup fallback
    }

    if (raw.length > maxLen) {
      return {
        valid: false,
        message: `Phone number cannot exceed ${maxLen} digits for ${iso}`,
      };
    }
    if (iso === 'IN' && raw.length < 10) {
      return {
        valid: false,
        message: 'Enter a valid 10-digit Indian mobile number',
      };
    }
  }

  const parsed = parsePhoneNumberFromString(raw, iso);
  if (!parsed || !parsed.isValid()) {
    return {
      valid: false,
      message:
        iso === 'IN'
          ? 'Enter a valid 10-digit Indian mobile number (starting with 6–9)'
          : `Enter a valid phone number for ${iso}`,
    };
  }

  if (iso === 'IN' && !/^[6-9]\d{9}$/.test(String(parsed.nationalNumber || ''))) {
    return {
      valid: false,
      message: 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9',
    };
  }

  if (parsed.country && parsed.country !== iso && !raw.startsWith('+')) {
    return {
      valid: false,
      message: `Phone number does not match ${iso} numbering rules`,
    };
  }

  return {
    valid: true,
    message: '',
    normalized: parsed.number,
    national: parsed.nationalNumber,
  };
}

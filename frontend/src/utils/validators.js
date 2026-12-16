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
export function validateFullName(name) {
  if (!name || !name.trim()) {
    return { valid: false, message: 'Full name is required' };
  }

  const raw = name.trim();
  if (/[<>]|(&lt;|&gt;|script|javascript:)/i.test(raw)) {
    return { valid: false, message: 'Full name cannot contain HTML tags or script injection' };
  }

  const normalized = raw.replace(/\s+/g, ' ');

  if (normalized.length < 2) {
    return { valid: false, message: 'Full name must be at least 2 characters' };
  }
  if (normalized.length > 100) {
    return { valid: false, message: 'Full name cannot exceed 100 characters' };
  }

  if (/\d/.test(normalized)) {
    return { valid: false, message: 'Full name cannot contain numbers' };
  }

  // Must have at least one alphabetical letter (including accented unicode letters)
  if (!/[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]/.test(normalized)) {
    return { valid: false, message: 'Full name must contain alphabetical characters' };
  }

  // Allowed: letters, spaces, hyphens, apostrophes, dots
  const allowedPattern = /^[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF\s'’\-\.·]+$/;
  if (!allowedPattern.test(normalized)) {
    return { valid: false, message: 'Full name contains invalid special characters' };
  }

  return { valid: true, message: '', normalized };
}

/**
 * Validates Email Address:
 * - Syntax, length, domain format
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
  return { valid: true, message: '', normalized: clean.toLowerCase() };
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

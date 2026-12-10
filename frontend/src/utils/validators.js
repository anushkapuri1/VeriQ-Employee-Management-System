// VeriQ Standardized Client-Side Validation Utilities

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

/**
 * Validates Phone number:
 * - Strips non-digit chars (except leading +)
 * - Checks length range (7 to 15 digits)
 */
export function validatePhone(phone, countryDial = '+91') {
  if (!phone || !phone.trim()) {
    return { valid: false, message: 'Mobile number is required' };
  }
  const cleanDigits = phone.replace(/[^\d]/g, '');
  if (cleanDigits.length < 7 || cleanDigits.length > 15) {
    return { valid: false, message: 'Mobile number must be between 7 and 15 digits' };
  }
  return { valid: true, message: '', normalized: phone.trim() };
}

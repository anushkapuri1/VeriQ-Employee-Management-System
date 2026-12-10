export const COUNTRIES = [
  { name: 'India', code: 'IN', dial: '+91', flag: '🇮🇳', currency: 'INR', symbol: '₹' },
  { name: 'United States', code: 'US', dial: '+1', flag: '🇺🇸', currency: 'USD', symbol: '$' },
  { name: 'United Kingdom', code: 'GB', dial: '+44', flag: '🇬🇧', currency: 'USD', symbol: '$' },
  { name: 'Canada', code: 'CA', dial: '+1', flag: '🇨🇦', currency: 'USD', symbol: '$' },
  { name: 'Australia', code: 'AU', dial: '+61', flag: '🇦🇺', currency: 'USD', symbol: '$' },
  { name: 'Germany', code: 'DE', dial: '+49', flag: '🇩🇪', currency: 'USD', symbol: '$' },
  { name: 'France', code: 'FR', dial: '+33', flag: '🇫🇷', currency: 'USD', symbol: '$' },
  { name: 'Japan', code: 'JP', dial: '+81', flag: '🇯🇵', currency: 'USD', symbol: '$' },
  { name: 'Singapore', code: 'SG', dial: '+65', flag: '🇸🇬', currency: 'USD', symbol: '$' },
  { name: 'United Arab Emirates', code: 'AE', dial: '+971', flag: '🇦🇪', currency: 'USD', symbol: '$' },
  { name: 'Netherlands', code: 'NL', dial: '+31', flag: '🇳🇱', currency: 'USD', symbol: '$' },
  { name: 'Switzerland', code: 'CH', dial: '+41', flag: '🇨🇭', currency: 'USD', symbol: '$' },
  { name: 'Brazil', code: 'BR', dial: '+55', flag: '🇧🇷', currency: 'USD', symbol: '$' },
  { name: 'China', code: 'CN', dial: '+86', flag: '🇨🇳', currency: 'USD', symbol: '$' },
  { name: 'Ireland', code: 'IE', dial: '+353', flag: '🇮🇪', currency: 'USD', symbol: '$' },
  { name: 'Spain', code: 'ES', dial: '+34', flag: '🇪🇸', currency: 'USD', symbol: '$' },
  { name: 'Italy', code: 'IT', dial: '+39', flag: '🇮🇹', currency: 'USD', symbol: '$' },
  { name: 'South Africa', code: 'ZA', dial: '+27', flag: '🇿🇦', currency: 'USD', symbol: '$' },
  { name: 'Mexico', code: 'MX', dial: '+52', flag: '🇲🇽', currency: 'USD', symbol: '$' },
  { name: 'Sweden', code: 'SE', dial: '+46', flag: '🇸🇪', currency: 'USD', symbol: '$' },
  { name: 'New Zealand', code: 'NZ', dial: '+64', flag: '🇳🇿', currency: 'USD', symbol: '$' },
  { name: 'Philippines', code: 'PH', dial: '+63', flag: '🇵🇭', currency: 'USD', symbol: '$' },
  { name: 'Indonesia', code: 'ID', dial: '+62', flag: '🇮🇩', currency: 'USD', symbol: '$' },
  { name: 'Malaysia', code: 'MY', dial: '+60', flag: '🇲🇾', currency: 'USD', symbol: '$' },
  { name: 'Saudi Arabia', code: 'SA', dial: '+966', flag: '🇸🇦', currency: 'USD', symbol: '$' },
  { name: 'Nigeria', code: 'NG', dial: '+234', flag: '🇳🇬', currency: 'USD', symbol: '$' },
  { name: 'Argentina', code: 'AR', dial: '+54', flag: '🇦🇷', currency: 'USD', symbol: '$' },
  { name: 'Austria', code: 'AT', dial: '+43', flag: '🇦🇹', currency: 'USD', symbol: '$' },
  { name: 'Belgium', code: 'BE', dial: '+32', flag: '🇧🇪', currency: 'USD', symbol: '$' },
  { name: 'Chile', code: 'CL', dial: '+56', flag: '🇨🇱', currency: 'USD', symbol: '$' },
  { name: 'Colombia', code: 'CO', dial: '+57', flag: '🇨🇴', currency: 'USD', symbol: '$' },
  { name: 'Denmark', code: 'DK', dial: '+45', flag: '🇩🇰', currency: 'USD', symbol: '$' },
  { name: 'Egypt', code: 'EG', dial: '+20', flag: '🇪🇬', currency: 'USD', symbol: '$' },
  { name: 'Finland', code: 'FI', dial: '+358', flag: '🇫🇮', currency: 'USD', symbol: '$' },
  { name: 'Greece', code: 'GR', dial: '+30', flag: '🇬🇷', currency: 'USD', symbol: '$' },
  { name: 'Hong Kong', code: 'HK', dial: '+852', flag: '🇭🇰', currency: 'USD', symbol: '$' },
  { name: 'Israel', code: 'IL', dial: '+972', flag: '🇮🇱', currency: 'USD', symbol: '$' },
  { name: 'Kenya', code: 'KE', dial: '+254', flag: '🇰🇪', currency: 'USD', symbol: '$' },
  { name: 'Norway', code: 'NO', dial: '+47', flag: '🇳🇴', currency: 'USD', symbol: '$' },
  { name: 'Poland', code: 'PL', dial: '+48', flag: '🇵🇱', currency: 'USD', symbol: '$' },
  { name: 'Portugal', code: 'PT', dial: '+351', flag: '🇵🇹', currency: 'USD', symbol: '$' },
  { name: 'Qatar', code: 'QA', dial: '+974', flag: '🇶🇦', currency: 'USD', symbol: '$' },
  { name: 'South Korea', code: 'KR', dial: '+82', flag: '🇰🇷', currency: 'USD', symbol: '$' },
  { name: 'Taiwan', code: 'TW', dial: '+886', flag: '🇹🇼', currency: 'USD', symbol: '$' },
  { name: 'Thailand', code: 'TH', dial: '+66', flag: '🇹🇭', currency: 'USD', symbol: '$' },
  { name: 'Turkey', code: 'TR', dial: '+90', flag: '🇹🇷', currency: 'USD', symbol: '$' },
  { name: 'Vietnam', code: 'VN', dial: '+84', flag: '🇻🇳', currency: 'USD', symbol: '$' },
];

export const getCountryByName = (name) => {
  if (!name) return COUNTRIES[0];
  const found = COUNTRIES.find((c) => c.name.toLowerCase() === name.toLowerCase());
  return found || COUNTRIES[0];
};

export const getCountryByDial = (dial) => {
  if (!dial) return COUNTRIES[0];
  const cleanDial = dial.startsWith('+') ? dial : `+${dial}`;
  const found = COUNTRIES.find((c) => c.dial === cleanDial);
  return found || COUNTRIES[0];
};

export const SUPPORTED_CURRENCIES = [
  { code: 'INR', symbol: '₹', label: 'INR (₹ - Indian Rupee)' },
  { code: 'USD', symbol: '$', label: 'USD ($ - US Dollar)' },
];

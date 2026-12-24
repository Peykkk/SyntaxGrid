export interface CountryDialEntry {
  code: string;
  name: string;
  dialCode: string;
  exampleLocal: string;
}

export const COUNTRY_DIAL_CODES: CountryDialEntry[] = [
  { code: 'PH', name: 'Philippines', dialCode: '+63', exampleLocal: '917 555 0192' },
  { code: 'US', name: 'United States', dialCode: '+1', exampleLocal: '415 555 0199' },
  { code: 'CA', name: 'Canada', dialCode: '+1', exampleLocal: '416 555 0142' },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', exampleLocal: '7700 900123' },
  { code: 'SG', name: 'Singapore', dialCode: '+65', exampleLocal: '9123 4567' },
  { code: 'JP', name: 'Japan', dialCode: '+81', exampleLocal: '90 1234 5678' },
  { code: 'AU', name: 'Australia', dialCode: '+61', exampleLocal: '412 345 678' },
  { code: 'IN', name: 'India', dialCode: '+91', exampleLocal: '98765 43210' },
  { code: 'DE', name: 'Germany', dialCode: '+49', exampleLocal: '151 23456789' },
  { code: 'KR', name: 'South Korea', dialCode: '+82', exampleLocal: '10 1234 5678' },
  { code: 'MY', name: 'Malaysia', dialCode: '+60', exampleLocal: '12 345 6789' },
  { code: 'ID', name: 'Indonesia', dialCode: '+62', exampleLocal: '812 3456 7890' },
  { code: 'VN', name: 'Vietnam', dialCode: '+84', exampleLocal: '91 234 5678' },
  { code: 'TH', name: 'Thailand', dialCode: '+66', exampleLocal: '81 234 5678' },
  { code: 'CN', name: 'China', dialCode: '+86', exampleLocal: '138 0013 8000' },
  { code: 'HK', name: 'Hong Kong', dialCode: '+852', exampleLocal: '5123 4567' },
  { code: 'TW', name: 'Taiwan', dialCode: '+886', exampleLocal: '912 345 678' },
  { code: 'NZ', name: 'New Zealand', dialCode: '+64', exampleLocal: '21 123 4567' },
  { code: 'FR', name: 'France', dialCode: '+33', exampleLocal: '6 12 34 56 78' },
  { code: 'IT', name: 'Italy', dialCode: '+39', exampleLocal: '312 345 6789' },
  { code: 'ES', name: 'Spain', dialCode: '+34', exampleLocal: '612 34 56 78' },
  { code: 'NL', name: 'Netherlands', dialCode: '+31', exampleLocal: '6 12345678' },
  { code: 'SE', name: 'Sweden', dialCode: '+46', exampleLocal: '70 123 45 67' },
  { code: 'NO', name: 'Norway', dialCode: '+47', exampleLocal: '412 34 567' },
  { code: 'DK', name: 'Denmark', dialCode: '+45', exampleLocal: '20 12 34 56' },
  { code: 'FI', name: 'Finland', dialCode: '+358', exampleLocal: '41 2345678' },
  { code: 'CH', name: 'Switzerland', dialCode: '+41', exampleLocal: '78 123 45 67' },
  { code: 'AT', name: 'Austria', dialCode: '+43', exampleLocal: '664 123456' },
  { code: 'BE', name: 'Belgium', dialCode: '+32', exampleLocal: '470 12 34 56' },
  { code: 'IE', name: 'Ireland', dialCode: '+353', exampleLocal: '87 123 4567' },
  { code: 'PT', name: 'Portugal', dialCode: '+351', exampleLocal: '912 345 678' },
  { code: 'PL', name: 'Poland', dialCode: '+48', exampleLocal: '512 345 678' },
  { code: 'CZ', name: 'Czech Republic', dialCode: '+420', exampleLocal: '601 123 456' },
  { code: 'GR', name: 'Greece', dialCode: '+30', exampleLocal: '691 234 5678' },
  { code: 'RO', name: 'Romania', dialCode: '+40', exampleLocal: '712 345 678' },
  { code: 'TR', name: 'Turkey', dialCode: '+90', exampleLocal: '532 123 45 67' },
  { code: 'AE', name: 'United Arab Emirates', dialCode: '+971', exampleLocal: '50 123 4567' },
  { code: 'SA', name: 'Saudi Arabia', dialCode: '+966', exampleLocal: '51 234 5678' },
  { code: 'QA', name: 'Qatar', dialCode: '+974', exampleLocal: '5012 3456' },
  { code: 'KW', name: 'Kuwait', dialCode: '+965', exampleLocal: '5012 3456' },
  { code: 'BH', name: 'Bahrain', dialCode: '+973', exampleLocal: '3600 1234' },
  { code: 'OM', name: 'Oman', dialCode: '+968', exampleLocal: '9212 3456' },
  { code: 'IL', name: 'Israel', dialCode: '+972', exampleLocal: '50 123 4567' },
  { code: 'EG', name: 'Egypt', dialCode: '+20', exampleLocal: '100 123 4567' },
  { code: 'ZA', name: 'South Africa', dialCode: '+27', exampleLocal: '82 123 4567' },
  { code: 'NG', name: 'Nigeria', dialCode: '+234', exampleLocal: '802 123 4567' },
  { code: 'KE', name: 'Kenya', dialCode: '+254', exampleLocal: '712 345678' },
  { code: 'BR', name: 'Brazil', dialCode: '+55', exampleLocal: '11 91234 5678' },
  { code: 'MX', name: 'Mexico', dialCode: '+52', exampleLocal: '55 1234 5678' },
  { code: 'AR', name: 'Argentina', dialCode: '+54', exampleLocal: '9 11 1234 5678' },
  { code: 'CL', name: 'Chile', dialCode: '+56', exampleLocal: '9 6123 4567' },
  { code: 'CO', name: 'Colombia', dialCode: '+57', exampleLocal: '321 1234567' },
  { code: 'PE', name: 'Peru', dialCode: '+51', exampleLocal: '912 345 678' },
  { code: 'PK', name: 'Pakistan', dialCode: '+92', exampleLocal: '300 1234567' },
  { code: 'BD', name: 'Bangladesh', dialCode: '+880', exampleLocal: '1812 345678' },
  { code: 'LK', name: 'Sri Lanka', dialCode: '+94', exampleLocal: '71 234 5678' },
  { code: 'NP', name: 'Nepal', dialCode: '+977', exampleLocal: '984 1234567' },
  { code: 'MM', name: 'Myanmar', dialCode: '+95', exampleLocal: '9 212 3456' },
  { code: 'KH', name: 'Cambodia', dialCode: '+855', exampleLocal: '91 234 567' },
  { code: 'LA', name: 'Laos', dialCode: '+856', exampleLocal: '20 55 123 456' },
  { code: 'BN', name: 'Brunei', dialCode: '+673', exampleLocal: '712 3456' },
  { code: 'MO', name: 'Macau', dialCode: '+853', exampleLocal: '6612 3456' },
  { code: 'UA', name: 'Ukraine', dialCode: '+380', exampleLocal: '50 123 4567' },
];

const SORTED_DIAL_CODES = Array.from(
  new Set(COUNTRY_DIAL_CODES.map((c) => c.dialCode))
).sort((a, b) => b.length - a.length);

export function findCountryEntry(countryName: string): CountryDialEntry | null {
  const normalized = countryName.trim().toLowerCase();
  if (!normalized) return null;
  return (
    COUNTRY_DIAL_CODES.find(
      (entry) =>
        entry.name.toLowerCase() === normalized || entry.code.toLowerCase() === normalized
    ) ?? null
  );
}

export function getCountryDialCode(countryName: string): string | null {
  return findCountryEntry(countryName)?.dialCode ?? null;
}

export function getCountryPhoneExample(countryName: string): string {
  return findCountryEntry(countryName)?.exampleLocal ?? '917 555 0192';
}

/**
 * Strips an existing international dial code prefix from a phone string to isolate local digits.
 */
export function stripKnownDialCode(rawPhone: string, preferredDialCode?: string | null): string {
  const trimmed = rawPhone.trim();
  if (!trimmed) return '';
  if (preferredDialCode && trimmed.startsWith(preferredDialCode)) {
    return trimmed.slice(preferredDialCode.length).trimStart();
  }
  for (const dial of SORTED_DIAL_CODES) {
    if (trimmed.startsWith(dial)) {
      return trimmed.slice(dial.length).trimStart();
    }
  }
  if (trimmed.startsWith('+')) {
    return trimmed.replace(/^\+\d{1,4}[\s\-]*/, '');
  }
  return trimmed;
}

export function splitPhoneByCountry(
  fullPhone: string,
  countryName: string
): { dialCode: string; localNumber: string } {
  const dialCode = getCountryDialCode(countryName) ?? '';
  const localNumber = stripKnownDialCode(fullPhone, dialCode || null);
  return { dialCode, localNumber };
}

export function formatPhoneWithCountry(localOrFullPhone: string, countryName: string): string {
  const dialCode = getCountryDialCode(countryName);
  const localPart = stripKnownDialCode(localOrFullPhone, dialCode).trim();
  if (!dialCode) return localOrFullPhone.trim();
  if (!localPart) return '';
  return `${dialCode} ${localPart}`.slice(0, 32);
}

/**
 * Validates that a phone number has a valid digit length and matches the selected country's dial code.
 */
export function validatePhoneForCountry(
  fullOrLocalPhone: string,
  countryName: string,
  required = false
): string | null {
  const cleaned = fullOrLocalPhone.trim();
  const entry = findCountryEntry(countryName);

  if (!cleaned) {
    return required ? 'Enter your phone number.' : null;
  }

  const formatted = entry ? formatPhoneWithCountry(cleaned, entry.name) : cleaned;
  if (entry && !formatted.startsWith(entry.dialCode)) {
    return `Phone number for ${entry.name} must start with ${entry.dialCode}.`;
  }

  const digits = formatted.replace(/\D/g, '');
  if (!/^\+?[0-9\s\-()]+$/.test(formatted) || digits.length < 7 || digits.length > 15) {
    return entry
      ? `Enter a valid ${entry.name} phone number (e.g., ${entry.dialCode} ${entry.exampleLocal}).`
      : 'Enter a valid phone number (7–15 digits, optional + country code).';
  }
  return null;
}

/**
 * Normalizes a phone number into canonical digits-only E.164 key for uniqueness hashing.
 */
export function normalizePhoneKey(phone: string, countryName?: string): string {
  const cleaned = phone.trim();
  if (!cleaned) return '';
  const formatted = countryName ? formatPhoneWithCountry(cleaned, countryName) : cleaned;
  const digits = formatted.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return '';
  return digits;
}

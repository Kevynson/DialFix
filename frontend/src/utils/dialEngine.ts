// DialEngine - Core transformation logic for phone numbers

export interface CountryData {
  code: string;
  name: string;
  dialCode: string;
  flag: string;
  trunkPrefix: string;
  hasException: boolean;
  exceptionType?: 'keep_zero' | 'add_one' | 'trunk_eight';
}

// Complete list of countries with their dialing codes and exceptions
export const COUNTRIES: CountryData[] = [
  { code: 'FR', name: 'France', dialCode: '+33', flag: '🇫🇷', trunkPrefix: '0', hasException: false },
  { code: 'US', name: 'États-Unis', dialCode: '+1', flag: '🇺🇸', trunkPrefix: '1', hasException: false },
  { code: 'GB', name: 'Royaume-Uni', dialCode: '+44', flag: '🇬🇧', trunkPrefix: '0', hasException: false },
  { code: 'DE', name: 'Allemagne', dialCode: '+49', flag: '🇩🇪', trunkPrefix: '0', hasException: false },
  { code: 'ES', name: 'Espagne', dialCode: '+34', flag: '🇪🇸', trunkPrefix: '', hasException: false },
  { code: 'IT', name: 'Italie', dialCode: '+39', flag: '🇮🇹', trunkPrefix: '0', hasException: true, exceptionType: 'keep_zero' },
  { code: 'MX', name: 'Mexique', dialCode: '+52', flag: '🇲🇽', trunkPrefix: '0', hasException: true, exceptionType: 'add_one' },
  { code: 'RU', name: 'Russie', dialCode: '+7', flag: '🇷🇺', trunkPrefix: '8', hasException: true, exceptionType: 'trunk_eight' },
  { code: 'CN', name: 'Chine', dialCode: '+86', flag: '🇨🇳', trunkPrefix: '0', hasException: false },
  { code: 'JP', name: 'Japon', dialCode: '+81', flag: '🇯🇵', trunkPrefix: '0', hasException: false },
  { code: 'BR', name: 'Brésil', dialCode: '+55', flag: '🇧🇷', trunkPrefix: '0', hasException: false },
  { code: 'IN', name: 'Inde', dialCode: '+91', flag: '🇮🇳', trunkPrefix: '0', hasException: false },
  { code: 'AU', name: 'Australie', dialCode: '+61', flag: '🇦🇺', trunkPrefix: '0', hasException: false },
  { code: 'CA', name: 'Canada', dialCode: '+1', flag: '🇨🇦', trunkPrefix: '1', hasException: false },
  { code: 'KR', name: 'Corée du Sud', dialCode: '+82', flag: '🇰🇷', trunkPrefix: '0', hasException: false },
  { code: 'NL', name: 'Pays-Bas', dialCode: '+31', flag: '🇳🇱', trunkPrefix: '0', hasException: false },
  { code: 'BE', name: 'Belgique', dialCode: '+32', flag: '🇧🇪', trunkPrefix: '0', hasException: false },
  { code: 'CH', name: 'Suisse', dialCode: '+41', flag: '🇨🇭', trunkPrefix: '0', hasException: false },
  { code: 'AT', name: 'Autriche', dialCode: '+43', flag: '🇦🇹', trunkPrefix: '0', hasException: false },
  { code: 'PT', name: 'Portugal', dialCode: '+351', flag: '🇵🇹', trunkPrefix: '', hasException: false },
  { code: 'PL', name: 'Pologne', dialCode: '+48', flag: '🇵🇱', trunkPrefix: '', hasException: false },
  { code: 'SE', name: 'Suède', dialCode: '+46', flag: '🇸🇪', trunkPrefix: '0', hasException: false },
  { code: 'NO', name: 'Norvège', dialCode: '+47', flag: '🇳🇴', trunkPrefix: '', hasException: false },
  { code: 'DK', name: 'Danemark', dialCode: '+45', flag: '🇩🇰', trunkPrefix: '', hasException: false },
  { code: 'FI', name: 'Finlande', dialCode: '+358', flag: '🇫🇮', trunkPrefix: '0', hasException: false },
  { code: 'IE', name: 'Irlande', dialCode: '+353', flag: '🇮🇪', trunkPrefix: '0', hasException: false },
  { code: 'GR', name: 'Grèce', dialCode: '+30', flag: '🇬🇷', trunkPrefix: '', hasException: false },
  { code: 'TR', name: 'Turquie', dialCode: '+90', flag: '🇹🇷', trunkPrefix: '0', hasException: false },
  { code: 'ZA', name: 'Afrique du Sud', dialCode: '+27', flag: '🇿🇦', trunkPrefix: '0', hasException: false },
  { code: 'EG', name: 'Égypte', dialCode: '+20', flag: '🇪🇬', trunkPrefix: '0', hasException: false },
  { code: 'MA', name: 'Maroc', dialCode: '+212', flag: '🇲🇦', trunkPrefix: '0', hasException: false },
  { code: 'TN', name: 'Tunisie', dialCode: '+216', flag: '🇹🇳', trunkPrefix: '', hasException: false },
  { code: 'DZ', name: 'Algérie', dialCode: '+213', flag: '🇩🇿', trunkPrefix: '0', hasException: false },
  { code: 'SA', name: 'Arabie Saoudite', dialCode: '+966', flag: '🇸🇦', trunkPrefix: '0', hasException: false },
  { code: 'AE', name: 'Émirats Arabes Unis', dialCode: '+971', flag: '🇦🇪', trunkPrefix: '0', hasException: false },
  { code: 'IL', name: 'Israël', dialCode: '+972', flag: '🇮🇱', trunkPrefix: '0', hasException: false },
  { code: 'SG', name: 'Singapour', dialCode: '+65', flag: '🇸🇬', trunkPrefix: '', hasException: false },
  { code: 'MY', name: 'Malaisie', dialCode: '+60', flag: '🇲🇾', trunkPrefix: '0', hasException: false },
  { code: 'TH', name: 'Thaïlande', dialCode: '+66', flag: '🇹🇭', trunkPrefix: '0', hasException: false },
  { code: 'VN', name: 'Viêt Nam', dialCode: '+84', flag: '🇻🇳', trunkPrefix: '0', hasException: false },
  { code: 'PH', name: 'Philippines', dialCode: '+63', flag: '🇵🇭', trunkPrefix: '0', hasException: false },
  { code: 'ID', name: 'Indonésie', dialCode: '+62', flag: '🇮🇩', trunkPrefix: '0', hasException: false },
  { code: 'AR', name: 'Argentine', dialCode: '+54', flag: '🇦🇷', trunkPrefix: '0', hasException: false },
  { code: 'CL', name: 'Chili', dialCode: '+56', flag: '🇨🇱', trunkPrefix: '0', hasException: false },
  { code: 'CO', name: 'Colombie', dialCode: '+57', flag: '🇨🇴', trunkPrefix: '0', hasException: false },
  { code: 'PE', name: 'Pérou', dialCode: '+51', flag: '🇵🇪', trunkPrefix: '0', hasException: false },
  { code: 'VE', name: 'Venezuela', dialCode: '+58', flag: '🇻🇪', trunkPrefix: '0', hasException: false },
  { code: 'NZ', name: 'Nouvelle-Zélande', dialCode: '+64', flag: '🇳🇿', trunkPrefix: '0', hasException: false },
  { code: 'HK', name: 'Hong Kong', dialCode: '+852', flag: '🇭🇰', trunkPrefix: '', hasException: false },
  { code: 'TW', name: 'Taïwan', dialCode: '+886', flag: '🇹🇼', trunkPrefix: '0', hasException: false },
];

// Clean phone number by removing all non-digit characters except +
export function cleanPhoneNumber(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

// Check if number is already in international format
export function isInternationalNumber(phone: string): boolean {
  const cleaned = cleanPhoneNumber(phone);
  return cleaned.startsWith('+') || cleaned.startsWith('00');
}

// Check if number is a short/emergency number (should not be modified)
export function isShortNumber(phone: string): boolean {
  const cleaned = cleanPhoneNumber(phone).replace(/^\+/, '');
  return cleaned.length <= 5;
}

// Transform a local number to international E.164 format
export function transformToInternational(
  localNumber: string,
  country: CountryData
): string {
  const cleaned = cleanPhoneNumber(localNumber);
  
  // Already international - return as is
  if (isInternationalNumber(cleaned)) {
    return cleaned;
  }
  
  // Short number - don't modify
  if (isShortNumber(cleaned)) {
    return cleaned;
  }
  
  let number = cleaned;
  
  // Handle country-specific exceptions
  switch (country.exceptionType) {
    case 'keep_zero':
      // Italy: Keep the leading 0
      return country.dialCode + number;
      
    case 'add_one':
      // Mexico: Add 1 after country code for mobile numbers
      if (number.startsWith(country.trunkPrefix)) {
        number = number.substring(country.trunkPrefix.length);
      }
      // Check if it's a mobile (starts with certain digits)
      if (number.length >= 10) {
        return country.dialCode + '1' + number;
      }
      return country.dialCode + number;
      
    case 'trunk_eight':
      // Russia: Remove 8 instead of 0
      if (number.startsWith('8')) {
        number = number.substring(1);
      }
      return country.dialCode + number;
      
    default:
      // Standard transformation: remove trunk prefix and add dial code
      if (country.trunkPrefix && number.startsWith(country.trunkPrefix)) {
        number = number.substring(country.trunkPrefix.length);
      }
      return country.dialCode + number;
  }
}

// Check if a phone number is eligible for transformation
export function isEligibleForTransformation(phone: string): boolean {
  if (!phone || phone.trim() === '') return false;
  if (isInternationalNumber(phone)) return false;
  if (isShortNumber(phone)) return false;
  return true;
}

// Search countries by name or dial code
export function searchCountries(query: string): CountryData[] {
  const lowerQuery = query.toLowerCase().trim();
  if (!lowerQuery) return COUNTRIES;
  
  return COUNTRIES.filter(country => 
    country.name.toLowerCase().includes(lowerQuery) ||
    country.dialCode.includes(lowerQuery) ||
    country.code.toLowerCase().includes(lowerQuery)
  );
}

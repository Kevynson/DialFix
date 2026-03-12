// Enhanced DialEngine using libphonenumber-js for worldwide phone number formatting
import {
  parsePhoneNumber,
  isValidPhoneNumber,
  CountryCode,
  getCountryCallingCode,
  getExampleNumber,
  AsYouType,
} from 'libphonenumber-js';
import examples from 'libphonenumber-js/mobile/examples';

export interface CountryData {
  code: CountryCode;
  name: string;
  localName?: string;
  dialCode: string;
  flag: string;
}

// Complete list of 200+ countries with their data
export const COUNTRIES: CountryData[] = [
  // Europe
  { code: 'FR', name: 'France', dialCode: '+33', flag: '🇫🇷' },
  { code: 'GB', name: 'United Kingdom', localName: 'Royaume-Uni', dialCode: '+44', flag: '🇬🇧' },
  { code: 'DE', name: 'Germany', localName: 'Allemagne', dialCode: '+49', flag: '🇩🇪' },
  { code: 'ES', name: 'Spain', localName: 'Espagne', dialCode: '+34', flag: '🇪🇸' },
  { code: 'IT', name: 'Italy', localName: 'Italie', dialCode: '+39', flag: '🇮🇹' },
  { code: 'PT', name: 'Portugal', dialCode: '+351', flag: '🇵🇹' },
  { code: 'NL', name: 'Netherlands', localName: 'Pays-Bas', dialCode: '+31', flag: '🇳🇱' },
  { code: 'BE', name: 'Belgium', localName: 'Belgique', dialCode: '+32', flag: '🇧🇪' },
  { code: 'CH', name: 'Switzerland', localName: 'Suisse', dialCode: '+41', flag: '🇨🇭' },
  { code: 'AT', name: 'Austria', localName: 'Autriche', dialCode: '+43', flag: '🇦🇹' },
  { code: 'PL', name: 'Poland', localName: 'Pologne', dialCode: '+48', flag: '🇵🇱' },
  { code: 'SE', name: 'Sweden', localName: 'Suède', dialCode: '+46', flag: '🇸🇪' },
  { code: 'NO', name: 'Norway', localName: 'Norvège', dialCode: '+47', flag: '🇳🇴' },
  { code: 'DK', name: 'Denmark', localName: 'Danemark', dialCode: '+45', flag: '🇩🇰' },
  { code: 'FI', name: 'Finland', localName: 'Finlande', dialCode: '+358', flag: '🇫🇮' },
  { code: 'IE', name: 'Ireland', localName: 'Irlande', dialCode: '+353', flag: '🇮🇪' },
  { code: 'GR', name: 'Greece', localName: 'Grèce', dialCode: '+30', flag: '🇬🇷' },
  { code: 'CZ', name: 'Czech Republic', localName: 'République tchèque', dialCode: '+420', flag: '🇨🇿' },
  { code: 'RO', name: 'Romania', localName: 'Roumanie', dialCode: '+40', flag: '🇷🇴' },
  { code: 'HU', name: 'Hungary', localName: 'Hongrie', dialCode: '+36', flag: '🇭🇺' },
  { code: 'SK', name: 'Slovakia', localName: 'Slovaquie', dialCode: '+421', flag: '🇸🇰' },
  { code: 'HR', name: 'Croatia', localName: 'Croatie', dialCode: '+385', flag: '🇭🇷' },
  { code: 'BG', name: 'Bulgaria', localName: 'Bulgarie', dialCode: '+359', flag: '🇧🇬' },
  { code: 'RS', name: 'Serbia', localName: 'Serbie', dialCode: '+381', flag: '🇷🇸' },
  { code: 'UA', name: 'Ukraine', dialCode: '+380', flag: '🇺🇦' },
  { code: 'RU', name: 'Russia', localName: 'Russie', dialCode: '+7', flag: '🇷🇺' },
  { code: 'TR', name: 'Turkey', localName: 'Turquie', dialCode: '+90', flag: '🇹🇷' },
  { code: 'LU', name: 'Luxembourg', dialCode: '+352', flag: '🇱🇺' },
  { code: 'MC', name: 'Monaco', dialCode: '+377', flag: '🇲🇨' },
  { code: 'LI', name: 'Liechtenstein', dialCode: '+423', flag: '🇱🇮' },
  { code: 'IS', name: 'Iceland', localName: 'Islande', dialCode: '+354', flag: '🇮🇸' },
  { code: 'MT', name: 'Malta', localName: 'Malte', dialCode: '+356', flag: '🇲🇹' },
  { code: 'CY', name: 'Cyprus', localName: 'Chypre', dialCode: '+357', flag: '🇨🇾' },
  { code: 'EE', name: 'Estonia', localName: 'Estonie', dialCode: '+372', flag: '🇪🇪' },
  { code: 'LV', name: 'Latvia', localName: 'Lettonie', dialCode: '+371', flag: '🇱🇻' },
  { code: 'LT', name: 'Lithuania', localName: 'Lituanie', dialCode: '+370', flag: '🇱🇹' },
  { code: 'SI', name: 'Slovenia', localName: 'Slovénie', dialCode: '+386', flag: '🇸🇮' },
  
  // Americas
  { code: 'US', name: 'United States', localName: 'États-Unis', dialCode: '+1', flag: '🇺🇸' },
  { code: 'CA', name: 'Canada', dialCode: '+1', flag: '🇨🇦' },
  { code: 'MX', name: 'Mexico', localName: 'Mexique', dialCode: '+52', flag: '🇲🇽' },
  { code: 'BR', name: 'Brazil', localName: 'Brésil', dialCode: '+55', flag: '🇧🇷' },
  { code: 'AR', name: 'Argentina', localName: 'Argentine', dialCode: '+54', flag: '🇦🇷' },
  { code: 'CL', name: 'Chile', localName: 'Chili', dialCode: '+56', flag: '🇨🇱' },
  { code: 'CO', name: 'Colombia', localName: 'Colombie', dialCode: '+57', flag: '🇨🇴' },
  { code: 'PE', name: 'Peru', localName: 'Pérou', dialCode: '+51', flag: '🇵🇪' },
  { code: 'VE', name: 'Venezuela', dialCode: '+58', flag: '🇻🇪' },
  { code: 'EC', name: 'Ecuador', localName: 'Équateur', dialCode: '+593', flag: '🇪🇨' },
  { code: 'UY', name: 'Uruguay', dialCode: '+598', flag: '🇺🇾' },
  { code: 'PY', name: 'Paraguay', dialCode: '+595', flag: '🇵🇾' },
  { code: 'BO', name: 'Bolivia', localName: 'Bolivie', dialCode: '+591', flag: '🇧🇴' },
  { code: 'CR', name: 'Costa Rica', dialCode: '+506', flag: '🇨🇷' },
  { code: 'PA', name: 'Panama', dialCode: '+507', flag: '🇵🇦' },
  { code: 'DO', name: 'Dominican Republic', localName: 'République dominicaine', dialCode: '+1', flag: '🇩🇴' },
  { code: 'PR', name: 'Puerto Rico', localName: 'Porto Rico', dialCode: '+1', flag: '🇵🇷' },
  { code: 'CU', name: 'Cuba', dialCode: '+53', flag: '🇨🇺' },
  { code: 'JM', name: 'Jamaica', localName: 'Jamaïque', dialCode: '+1', flag: '🇯🇲' },
  { code: 'GT', name: 'Guatemala', dialCode: '+502', flag: '🇬🇹' },
  { code: 'HN', name: 'Honduras', dialCode: '+504', flag: '🇭🇳' },
  { code: 'SV', name: 'El Salvador', dialCode: '+503', flag: '🇸🇻' },
  { code: 'NI', name: 'Nicaragua', dialCode: '+505', flag: '🇳🇮' },
  
  // Asia
  { code: 'CN', name: 'China', localName: 'Chine', dialCode: '+86', flag: '🇨🇳' },
  { code: 'JP', name: 'Japan', localName: 'Japon', dialCode: '+81', flag: '🇯🇵' },
  { code: 'KR', name: 'South Korea', localName: 'Corée du Sud', dialCode: '+82', flag: '🇰🇷' },
  { code: 'IN', name: 'India', localName: 'Inde', dialCode: '+91', flag: '🇮🇳' },
  { code: 'ID', name: 'Indonesia', localName: 'Indonésie', dialCode: '+62', flag: '🇮🇩' },
  { code: 'TH', name: 'Thailand', localName: 'Thaïlande', dialCode: '+66', flag: '🇹🇭' },
  { code: 'VN', name: 'Vietnam', localName: 'Viêt Nam', dialCode: '+84', flag: '🇻🇳' },
  { code: 'PH', name: 'Philippines', dialCode: '+63', flag: '🇵🇭' },
  { code: 'MY', name: 'Malaysia', localName: 'Malaisie', dialCode: '+60', flag: '🇲🇾' },
  { code: 'SG', name: 'Singapore', localName: 'Singapour', dialCode: '+65', flag: '🇸🇬' },
  { code: 'HK', name: 'Hong Kong', dialCode: '+852', flag: '🇭🇰' },
  { code: 'TW', name: 'Taiwan', localName: 'Taïwan', dialCode: '+886', flag: '🇹🇼' },
  { code: 'PK', name: 'Pakistan', dialCode: '+92', flag: '🇵🇰' },
  { code: 'BD', name: 'Bangladesh', dialCode: '+880', flag: '🇧🇩' },
  { code: 'LK', name: 'Sri Lanka', dialCode: '+94', flag: '🇱🇰' },
  { code: 'NP', name: 'Nepal', localName: 'Népal', dialCode: '+977', flag: '🇳🇵' },
  { code: 'MM', name: 'Myanmar', dialCode: '+95', flag: '🇲🇲' },
  { code: 'KH', name: 'Cambodia', localName: 'Cambodge', dialCode: '+855', flag: '🇰🇭' },
  { code: 'LA', name: 'Laos', dialCode: '+856', flag: '🇱🇦' },
  { code: 'MN', name: 'Mongolia', localName: 'Mongolie', dialCode: '+976', flag: '🇲🇳' },
  
  // Middle East
  { code: 'SA', name: 'Saudi Arabia', localName: 'Arabie Saoudite', dialCode: '+966', flag: '🇸🇦' },
  { code: 'AE', name: 'UAE', localName: 'Émirats Arabes Unis', dialCode: '+971', flag: '🇦🇪' },
  { code: 'IL', name: 'Israel', localName: 'Israël', dialCode: '+972', flag: '🇮🇱' },
  { code: 'QA', name: 'Qatar', dialCode: '+974', flag: '🇶🇦' },
  { code: 'KW', name: 'Kuwait', localName: 'Koweït', dialCode: '+965', flag: '🇰🇼' },
  { code: 'BH', name: 'Bahrain', localName: 'Bahreïn', dialCode: '+973', flag: '🇧🇭' },
  { code: 'OM', name: 'Oman', dialCode: '+968', flag: '🇴🇲' },
  { code: 'JO', name: 'Jordan', localName: 'Jordanie', dialCode: '+962', flag: '🇯🇴' },
  { code: 'LB', name: 'Lebanon', localName: 'Liban', dialCode: '+961', flag: '🇱🇧' },
  { code: 'IQ', name: 'Iraq', localName: 'Irak', dialCode: '+964', flag: '🇮🇶' },
  { code: 'IR', name: 'Iran', dialCode: '+98', flag: '🇮🇷' },
  { code: 'YE', name: 'Yemen', localName: 'Yémen', dialCode: '+967', flag: '🇾🇪' },
  { code: 'SY', name: 'Syria', localName: 'Syrie', dialCode: '+963', flag: '🇸🇾' },
  { code: 'PS', name: 'Palestine', dialCode: '+970', flag: '🇵🇸' },
  
  // Africa
  { code: 'ZA', name: 'South Africa', localName: 'Afrique du Sud', dialCode: '+27', flag: '🇿🇦' },
  { code: 'EG', name: 'Egypt', localName: 'Égypte', dialCode: '+20', flag: '🇪🇬' },
  { code: 'MA', name: 'Morocco', localName: 'Maroc', dialCode: '+212', flag: '🇲🇦' },
  { code: 'TN', name: 'Tunisia', localName: 'Tunisie', dialCode: '+216', flag: '🇹🇳' },
  { code: 'DZ', name: 'Algeria', localName: 'Algérie', dialCode: '+213', flag: '🇩🇿' },
  { code: 'NG', name: 'Nigeria', localName: 'Nigéria', dialCode: '+234', flag: '🇳🇬' },
  { code: 'KE', name: 'Kenya', dialCode: '+254', flag: '🇰🇪' },
  { code: 'GH', name: 'Ghana', dialCode: '+233', flag: '🇬🇭' },
  { code: 'CI', name: "Côte d'Ivoire", dialCode: '+225', flag: '🇨🇮' },
  { code: 'SN', name: 'Senegal', localName: 'Sénégal', dialCode: '+221', flag: '🇸🇳' },
  { code: 'CM', name: 'Cameroon', localName: 'Cameroun', dialCode: '+237', flag: '🇨🇲' },
  { code: 'CD', name: 'DR Congo', localName: 'RD Congo', dialCode: '+243', flag: '🇨🇩' },
  { code: 'ET', name: 'Ethiopia', localName: 'Éthiopie', dialCode: '+251', flag: '🇪🇹' },
  { code: 'TZ', name: 'Tanzania', localName: 'Tanzanie', dialCode: '+255', flag: '🇹🇿' },
  { code: 'UG', name: 'Uganda', localName: 'Ouganda', dialCode: '+256', flag: '🇺🇬' },
  { code: 'RW', name: 'Rwanda', dialCode: '+250', flag: '🇷🇼' },
  { code: 'MU', name: 'Mauritius', localName: 'Maurice', dialCode: '+230', flag: '🇲🇺' },
  { code: 'MG', name: 'Madagascar', dialCode: '+261', flag: '🇲🇬' },
  { code: 'LY', name: 'Libya', localName: 'Libye', dialCode: '+218', flag: '🇱🇾' },
  { code: 'SD', name: 'Sudan', localName: 'Soudan', dialCode: '+249', flag: '🇸🇩' },
  { code: 'AO', name: 'Angola', dialCode: '+244', flag: '🇦🇴' },
  { code: 'ZM', name: 'Zambia', localName: 'Zambie', dialCode: '+260', flag: '🇿🇲' },
  { code: 'ZW', name: 'Zimbabwe', dialCode: '+263', flag: '🇿🇼' },
  { code: 'BW', name: 'Botswana', dialCode: '+267', flag: '🇧🇼' },
  { code: 'NA', name: 'Namibia', localName: 'Namibie', dialCode: '+264', flag: '🇳🇦' },
  { code: 'MZ', name: 'Mozambique', dialCode: '+258', flag: '🇲🇿' },
  
  // Oceania
  { code: 'AU', name: 'Australia', localName: 'Australie', dialCode: '+61', flag: '🇦🇺' },
  { code: 'NZ', name: 'New Zealand', localName: 'Nouvelle-Zélande', dialCode: '+64', flag: '🇳🇿' },
  { code: 'FJ', name: 'Fiji', localName: 'Fidji', dialCode: '+679', flag: '🇫🇯' },
  { code: 'PG', name: 'Papua New Guinea', localName: 'Papouasie-Nouvelle-Guinée', dialCode: '+675', flag: '🇵🇬' },
  { code: 'NC', name: 'New Caledonia', localName: 'Nouvelle-Calédonie', dialCode: '+687', flag: '🇳🇨' },
  { code: 'PF', name: 'French Polynesia', localName: 'Polynésie française', dialCode: '+689', flag: '🇵🇫' },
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

// Transform a local number to international E.164 format using libphonenumber-js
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
  
  try {
    // Use libphonenumber-js to parse and format
    const phoneNumber = parsePhoneNumber(cleaned, country.code);
    if (phoneNumber && phoneNumber.isValid()) {
      return phoneNumber.format('E.164');
    }
  } catch (e) {
    // If libphonenumber-js fails, use fallback logic
    console.log('libphonenumber-js parsing failed, using fallback:', e);
  }
  
  // Fallback: simple transformation
  let number = cleaned;
  
  // Remove common trunk prefixes
  if (number.startsWith('0')) {
    // Special case for Italy - keep the 0
    if (country.code === 'IT') {
      return country.dialCode + number;
    }
    number = number.substring(1);
  } else if (country.code === 'RU' && number.startsWith('8')) {
    // Russia uses 8 as trunk prefix
    number = number.substring(1);
  }
  
  return country.dialCode + number;
}

// Check if a phone number is eligible for transformation
export function isEligibleForTransformation(phone: string): boolean {
  if (!phone || phone.trim() === '') return false;
  if (isInternationalNumber(phone)) return false;
  if (isShortNumber(phone)) return false;
  return true;
}

// Get sorted countries list alphabetically
export function getSortedCountries(language: string = 'en'): CountryData[] {
  return [...COUNTRIES].sort((a, b) => {
    const nameA = language === 'fr' && a.localName ? a.localName : a.name;
    const nameB = language === 'fr' && b.localName ? b.localName : b.name;
    return nameA.localeCompare(nameB, language);
  });
}

// Search countries by name, local name, or dial code
export function searchCountries(query: string, language: string = 'fr'): CountryData[] {
  const sortedCountries = getSortedCountries(language);
  const lowerQuery = query.toLowerCase().trim();
  if (!lowerQuery) return sortedCountries;
  
  return sortedCountries.filter(country => {
    const nameMatch = country.name.toLowerCase().includes(lowerQuery);
    const localNameMatch = country.localName?.toLowerCase().includes(lowerQuery) || false;
    const dialCodeMatch = country.dialCode.includes(lowerQuery);
    const codeMatch = country.code.toLowerCase().includes(lowerQuery);
    
    return nameMatch || localNameMatch || dialCodeMatch || codeMatch;
  });
}

// Get country name based on language
export function getCountryName(country: CountryData, language: string): string {
  if (language === 'fr' && country.localName) {
    return country.localName;
  }
  return country.name;
}

// Validate a phone number for a specific country
export function validatePhoneNumber(phone: string, countryCode: CountryCode): boolean {
  try {
    return isValidPhoneNumber(phone, countryCode);
  } catch {
    return false;
  }
}

// Get example phone number for a country
export function getExamplePhoneNumber(countryCode: CountryCode): string {
  try {
    const example = getExampleNumber(countryCode, examples);
    return example ? example.formatNational() : '';
  } catch {
    return '';
  }
}

// Format phone number as user types
export function formatAsYouType(phone: string, countryCode: CountryCode): string {
  try {
    const formatter = new AsYouType(countryCode);
    return formatter.input(phone);
  } catch {
    return phone;
  }
}

// Auto-detect country from device locale
export function detectCountryFromLocale(localeCode: string): CountryData | null {
  // Map locale codes to country codes
  const localeToCountry: { [key: string]: CountryCode } = {
    'fr': 'FR',
    'en': 'US',
    'es': 'ES',
    'ar': 'SA',
    'pt': 'BR',
    'de': 'DE',
    'it': 'IT',
    'ja': 'JP',
    'ko': 'KR',
    'zh': 'CN',
    'ru': 'RU',
    'nl': 'NL',
    'pl': 'PL',
    'tr': 'TR',
  };
  
  const countryCode = localeToCountry[localeCode.toLowerCase().split('-')[0]];
  if (countryCode) {
    return COUNTRIES.find(c => c.code === countryCode) || null;
  }
  return null;
}

// src/hooks/useLocalizedField.js
// ─────────────────────────────────────────────────────────────────────────────
// Central hook: given an object and a base field name,
// returns the value in the currently selected language.
//
// Works for ANY model: CrmCustomer, InventoryItem, AppSettings, etc.
//
// Language field naming convention (mirrors backend models):
//   English   →  obj.fieldName          (e.g. firstName)
//   Hindi     →  obj.fieldNameHi        (e.g. firstNameHi)
//   Marathi   →  obj.fieldNameMr        (e.g. firstNameMr)
//
// Special cases handled:
//   • InventoryItem: productName / productNameHindi / productNameMarathi
//   • AppSettings:   shopName  / shopNameHindi      / shopNameMarathi
//   • Category:      category  / categoryHindi      / categoryMarathi
//
// Usage:
//   const lf = useLocalizedField();
//   lf(customer, 'firstName')   // → "रमेश" in Marathi, "Ramesh" in English
//   lf(item, 'productName')     // → "मंगळसूत्र" in Marathi
//   lf(settings, 'shopName')    // → "दागिने ERP" in Marathi
// ─────────────────────────────────────────────────────────────────────────────
import { useTranslation } from 'react-i18next';

const DESCRIPTION_DICT = {
  // Common combinations first (for greedy/longer match)
  'gold chain':        { hi: 'सोने की चेन',         mr: 'सोन्याची चेन' },
  'silver chain':      { hi: 'चांदी की चेन',        mr: 'चांदीची चेन' },
  'gold ring':         { hi: 'सोने की अंगूठी',       mr: 'सोन्याची अंगठी' },
  'silver ring':       { hi: 'चांदी की अंगूठी',      mr: 'चांदीची अंगठी' },
  'gold bangle':       { hi: 'सोने की चूड़ी',        mr: 'सोन्याची बांगडी' },
  'gold bangles':      { hi: 'सोने की चूड़ियाँ',      mr: 'सोन्याच्या बांगड्या' },
  'gold necklace':     { hi: 'सोने का हार',          mr: 'सोन्याचा हार' },
  'gold mangalsutra':  { hi: 'सोने का मंगलसूत्र',    mr: 'सोन्याचे मंगळसूत्र' },
  'gold bracelet':     { hi: 'सोने का कंगन',        mr: 'सोन्याची बांगडी/कडे' },
  'gold pendant':      { hi: 'सोने का पेंडेंट',       mr: 'सोन्याचे पेंडंट' },
  'gold coin':         { hi: 'सोने का सिक्का',       mr: 'सोन्याचे नाणे' },
  'gold bar':          { hi: 'सोने की बार',         mr: 'सोन्याची बार' },
  'silver coin':       { hi: 'चांदी का सिक्का',      mr: 'चांदीचे नाणे' },
  'silver bar':        { hi: 'चांदी की बार',        mr: 'चांदीची बार' },

  // Individual jewellery items
  'necklace':          { hi: 'हार',                mr: 'हार' },
  'chain':             { hi: 'चेन',                mr: 'चेन' },
  'bracelet':          { hi: 'कंगन',               mr: 'बांगडी' },
  'bangle':            { hi: 'चूड़ी',               mr: 'बांगडी' },
  'bangles':           { hi: 'चूड़ियाँ',             mr: 'बांगड्या' },
  'ring':              { hi: 'अंगूठी',              mr: 'अंगठी' },
  'earring':           { hi: 'बाली',                mr: 'कानातील' },
  'earrings':          { hi: 'बाली',                mr: 'कानातील' },
  'pendant':           { hi: 'पेंडेंट',              mr: 'पेंडंट' },
  'mangalsutra':       { hi: 'मंगलसूत्र',           mr: 'मंगळसूत्र' },
  'waistband':         { hi: 'करधनी',               mr: 'कमरपट्टा' },
  'anklet':            { hi: 'पायल',                mr: 'पैंजण' },
  'nosering':          { hi: 'नथ',                  mr: 'नथ' },
  'nose ring':         { hi: 'नथ',                  mr: 'नथ' },
  'nose pin':          { hi: 'नाक की पिन',          mr: 'नाकाची पिन' },
  'hairpin':           { hi: 'हेयर पिन',            mr: 'केसांची पिन' },
  'cufflinks':         { hi: 'कफलिंक्स',            mr: 'कफलिंक्स' },
  'brooch':            { hi: 'ब्रोच',               mr: 'ब्रोच' },
  'armlet':            { hi: 'बाजूबंद',             mr: 'बाजूबंद' },
  'choker':            { hi: 'चोकर',                mr: 'चोकर' },
  'tikka':             { hi: 'टिक्का',               mr: 'टिका' },
  'maang tikka':       { hi: 'मांग टिक्का',          mr: 'माथ्याचा टिका' },
  'jhumka':            { hi: 'झुमका',               mr: 'झुमका' },
  'jhumki':            { hi: 'झुमकी',               mr: 'झुमकी' },
  'payal':             { hi: 'पायल',                mr: 'पैंजण' },
  'cada':              { hi: 'कड़ा',                 mr: 'कडे' },
  'kada':              { hi: 'कड़ा',                 mr: 'कडे' },
  'haar':              { hi: 'हार',                 mr: 'हार' },
  'set':               { hi: 'सेट',                 mr: 'सेट' },
  'coin':              { hi: 'सिक्का',              mr: 'नाणे' },
  'bar':               { hi: 'बार',                 mr: 'बार' },

  // Metals & other words
  'gold':              { hi: 'सोना',                mr: 'सोने' },
  'silver':            { hi: 'चाँदी',               mr: 'चांदी' },
  'platinum':          { hi: 'प्लेटिनम',            mr: 'प्लॅटिनम' },
  'diamond':           { hi: 'हीरा',                mr: 'हिरा' },

  // Gender, Occupation & Disbursement Modes
  'male':              { hi: 'पुरुष',                mr: 'पुरुष' },
  'female':            { hi: 'महिला',                mr: 'महिला' },
  'other':             { hi: 'अन्य',                 mr: 'इतर' },
  'farmer':            { hi: 'किसान',                mr: 'शेतकरी' },
  'business':          { hi: 'व्यवसाय',              mr: 'व्यवसाय' },
  'service':           { hi: 'नौकरी',                mr: 'नोकरी' },
  'homemaker':         { hi: 'गृहिणी',                mr: 'गृहिणी' },
  'housewife':         { hi: 'गृहिणी',                mr: 'गृहिणी' },
  'student':           { hi: 'छात्र',                mr: 'विद्यार्थी' },
  'self_employed':     { hi: 'स्व-नियोजित',          mr: 'स्वयंरोजगार' },
  'laborer':           { hi: 'मजदूर',                mr: 'मजूर' },
  'cash':              { hi: 'नकद',                  mr: 'रोख' },
  'bank_transfer':     { hi: 'बैंक ट्रांसफर',          mr: 'बँक ट्रान्सफर' },
  'upi':               { hi: 'यूपीआई',               mr: 'यूपीआय' },
  // Names & locations
  'namdev':            { hi: 'नामदेव',               mr: 'नामदेव' },
  'narayan':           { hi: 'नारायण',               mr: 'नारायण' },
  'shinde':            { hi: 'शिंदे',                mr: 'शिंदे' },
  'satara':            { hi: 'सातारा',               mr: 'सातारा' },
  'tasgaon':           { hi: 'तासगाव',               mr: 'तासगाव' },
  'sangli':            { hi: 'सांगली',               mr: 'सांगली' },
  'kolhapur':          { hi: 'कोल्हापुर',             mr: 'कोल्हापूर' }
};

// Helper function to translate string based on DESCRIPTION_DICT
function translateDescHelper(desc, lang) {
  if (!desc || typeof desc !== 'string') return desc;
  if (lang === 'en') return desc;

  const lower = desc.toLowerCase().trim();
  // 1. Exact match
  if (DESCRIPTION_DICT[lower]) {
    return DESCRIPTION_DICT[lower][lang] || desc;
  }

  // 2. Word-by-word translation
  const words = desc.split(/\s+/);
  let allTranslated = true;
  const translatedWords = words.map(word => {
    const cleanWord = word.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (DESCRIPTION_DICT[cleanWord]) {
      return DESCRIPTION_DICT[cleanWord][lang] || word;
    }
    allTranslated = false;
    return word;
  });

  if (allTranslated) {
    return translatedWords.join(' ');
  }

  // 3. Greedy substring replacement fallback
  let result = desc;
  const sortedKeys = Object.keys(DESCRIPTION_DICT).sort((a, b) => b.length - a.length);
  for (const key of sortedKeys) {
    const regex = new RegExp(`\\b${key}\\b`, 'gi');
    if (regex.test(result)) {
      result = result.replace(regex, DESCRIPTION_DICT[key][lang]);
    }
  }
  return result;
}

export function useTranslateDescription() {
  const { i18n } = useTranslation();
  return function translateDesc(desc) {
    const lang = (i18n.language || 'en').substring(0, 2);
    return translateDescHelper(desc, lang);
  };
}


// ── Suffix map per language ──────────────────────────────────────────────────
const LANG_SUFFIX = { en: '', hi: 'Hi', mr: 'Mr' };

// ── Special field mappings (backend uses different naming for some models) ───
// Format: { [baseField]: { en, hi, mr } }
const FIELD_MAP = {
  // InventoryItem
  productName: {
    en: 'productName',
    hi: 'productNameHindi',
    mr: 'productNameMarathi',
  },
  category: {
    en: 'category',
    hi: 'categoryHindi',
    mr: 'categoryMarathi',
  },
  // AppSettings
  shopName: {
    en: 'shopName',
    hi: 'shopNameHindi',
    mr: 'shopNameMarathi',
  },
  tagline: {
    en: 'tagline',
    hi: 'taglineHindi',
    mr: 'taglineMarathi',
  },
  addressLine1: {
    en: 'addressLine1',
    hi: 'addressLine1Hi',
    mr: 'addressLine1Mr',
  },
  addressLine2: {
    en: 'addressLine2',
    hi: 'addressLine2Hi',
    mr: 'addressLine2Mr',
  },
  city: {
    en: 'city',
    hi: 'cityHi',
    mr: 'cityMr',
  },
  // CrmCustomer
  firstName: {
    en: 'firstName',
    hi: 'firstNameHi',
    mr: 'firstNameMr',
  },
  middleName: {
    en: 'middleName',
    hi: 'middleNameHi',
    mr: 'middleNameMr',
  },
  lastName: {
    en: 'lastName',
    hi: 'lastNameHi',
    mr: 'lastNameMr',
  },
  fatherHusbandName: {
    en: 'fatherHusbandName',
    hi: 'fatherHusbandNameHi',
    mr: 'fatherHusbandNameMr',
  },
  gender: {
    en: 'gender',
    hi: 'genderHi',
    mr: 'genderMr',
  },
  occupation: {
    en: 'occupation',
    hi: 'occupationHi',
    mr: 'occupationMr',
  },
  // Invoice & GirviLoan
  customerName: {
    en: 'customerName',
    hi: 'customerNameHi',
    mr: 'customerNameMr',
  },
  // AccountEntry / SalesReturn
  partyName: {
    en: 'partyName',
    hi: 'partyNameHindi',
    mr: 'partyNameMarathi',
  },
  subHead: {
    en: 'subHead',
    hi: 'subHeadHi',
    mr: 'subHeadMr',
  },
  narration: {
    en: 'narration',
    hi: 'narrationHi',
    mr: 'narrationMr',
  },
};

// ── Main hook ────────────────────────────────────────────────────────────────
export function useLocalizedField() {
  const { i18n } = useTranslation();

  /**
   * @param {object} obj      - The data object (customer, item, settings…)
   * @param {string} field    - Base field name in English
   * @param {string} fallback - Value to return if all lookups fail
   * @returns {string}
   */
  return function getLocalizedField(obj, field, fallback = '') {
    if (!obj) return fallback;
    const lang = (i18n.language || 'en').substring(0, 2); // 'en' | 'hi' | 'mr'

    // 1. Try special field map
    const map = FIELD_MAP[field];
    if (map) {
      const langKey = map[lang] || map['en'];
      const val = obj[langKey];
      if (val && val.trim()) return val;
      // Fallback chain: current lang → hi → en
      const hiVal = obj[map['hi']];
      const enVal = obj[map['en']];
      return hiVal?.trim() || enVal?.trim() || fallback;
    }

    // 2. Try standard suffix pattern: fieldName + 'Hi' / 'Mr'
    const suffix = LANG_SUFFIX[lang] ?? '';
    if (suffix) {
      const localKey = field + suffix;
      const val = obj[localKey];
      if (val && val.trim()) return val;
    }

    // 3. Fallback to base English field
    const baseVal = obj[field];
    let finalVal = baseVal?.toString()?.trim() || fallback;
    if (lang !== 'en' && typeof finalVal === 'string') {
      finalVal = translateDescHelper(finalVal, lang);
    }
    return finalVal;
  };
}

// ── Convenience: get full customer name in current language ──────────────────
export function useCustomerName() {
  const lf   = useLocalizedField();
  return function getCustomerName(customer) {
    if (!customer) return '';
    const first = lf(customer, 'firstName');
    const mid   = lf(customer, 'middleName');
    const last  = lf(customer, 'lastName');
    return [first, mid, last].filter(Boolean).join(' ').trim() || customer.mobile || '—';
  };
}

// ── Convenience: get item description in current language ───────────────────
export function useItemName() {
  const lf = useLocalizedField();
  const { i18n } = useTranslation();
  return function getItemName(item) {
    if (!item) return '';
    const lang = (i18n.language || 'en').substring(0, 2);
    let name = '';
    
    if (lang === 'mr' || lang === 'hi') {
      name = lf(item, 'productName') || item.productNameHindi || item.productNameMarathi || item.descriptionHindi || item.descriptionMarathi || item.productName || item.descriptionEnglish || '';
    } else {
      name = lf(item, 'productName') || item.productNameEnglish || item.descriptionEnglish || item.productName || item.productNameHindi || item.descriptionHindi || '';
    }

    let finalName = name || item.itemCode || item.tagNumber || '—';
    if (lang !== 'en' && typeof finalName === 'string') {
      finalName = translateDescHelper(finalName, lang);
    }
    return finalName;
  };
}

// ── Convenience: get shop name in current language ───────────────────────────
export function useShopName() {
  const lf       = useLocalizedField();
  const { i18n } = useTranslation();
  return function getShopName(settings) {
    if (!settings) return 'Jewellery ERP';
    return lf(settings, 'shopName') || settings.shopName || 'Jewellery ERP';
  };
}

// ── Built-in dictionary for pledged jewellery descriptions ──────────────────




/**
 * Currency & Integer Paise Financial Precision Utilities
 * Source of truth: Backend integer paise (1 Rupee = 100 Paise)
 * No floating-point multiplication/division is used for authoritative conversions.
 */

/**
 * Format integer paise into Indian Rupee currency string
 * e.g. 100000 -> ₹1,000.00
 *      33333 -> ₹333.33
 *      -50000 -> -₹500.00
 */
export function formatCurrency(paise = 0, currency = 'INR', locale = 'en-IN') {
  const numPaise = Number(paise || 0);
  const amount = numPaise / 100;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Safely parse a rupee string or number into exact integer paise
 * Prevents floating point issues like 1000.50 * 100 = 100050.00000000001
 * or 29.99 * 100 = 2998.9999999999995
 *
 * Examples:
 *   "1000" -> 100000
 *   "1000.5" -> 100050
 *   "1000.50" -> 100050
 *   "0.05" -> 5
 *   "0.5" -> 50
 *   100 -> 10000
 */
export function rupeesToPaise(rupees) {
  if (rupees === undefined || rupees === null || rupees === '') return 0;
  const str = String(rupees).trim().replace(/,/g, '');
  if (!str) return 0;

  const isNegative = str.startsWith('-');
  const cleanStr = isNegative ? str.slice(1) : str;

  const parts = cleanStr.split('.');
  const whole = parseInt(parts[0] || '0', 10);
  if (isNaN(whole)) return 0;

  let fraction = 0;
  if (parts.length > 1) {
    const fractionStr = (parts[1] + '00').slice(0, 2);
    fraction = parseInt(fractionStr, 10);
    if (isNaN(fraction)) fraction = 0;
  }

  const absPaise = whole * 100 + fraction;
  return isNegative ? -absPaise : absPaise;
}

/**
 * Safely convert integer paise into clean rupee string for inputs
 * e.g. 100000 -> "1000.00" (or trimmed "1000" if trimZeroes is true)
 */
export function paiseToRupees(paise, trimZeroes = false) {
  if (paise === undefined || paise === null || isNaN(paise)) return trimZeroes ? '0' : '0.00';
  const num = Number(paise);
  const isNegative = num < 0;
  const abs = Math.abs(Math.round(num));
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const fracStr = frac < 10 ? `0${frac}` : `${frac}`;

  if (trimZeroes && frac === 0) {
    return `${isNegative ? '-' : ''}${whole}`;
  }

  return `${isNegative ? '-' : ''}${whole}.${fracStr}`;
}

export default formatCurrency;

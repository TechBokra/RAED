/**
 * تطبيع أرقام الهاتف إلى الصيغة الدولية أرقامًا فقط (بلا + ولا مسافات)، وهي صيغة روابط واتساب
 * ومخزن الهواتف في القاعدة (`^[0-9]{10,15}$`).
 *
 * المنصة مصرية الانطلاق: الرقم المحلي (01012345678) يُحوَّل إلى 201012345678.
 * ما عداه يُقبل إذا كان دوليًا صريحًا (+ أو 00 في أوله) أو بدأ برمز دولة وطوله معقول.
 */

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const EASTERN_ARABIC_INDIC = '۰۱۲۳۴۵۶۷۸۹';

function toLatinDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (c) => {
    const i = ARABIC_INDIC.indexOf(c);
    return String(i >= 0 ? i : EASTERN_ARABIC_INDIC.indexOf(c));
  });
}

/** الرقم الدولي أرقامًا فقط، أو null إن لم يكن صالحًا. */
export function normalizePhone(input: string): string | null {
  const raw = toLatinDigits(input).trim();
  if (raw === '') return null;
  const explicitInternational = raw.startsWith('+') || raw.startsWith('00');
  let digits = raw.replace(/\D/g, '');
  if (raw.startsWith('00')) digits = digits.slice(2);

  // محلي مصري: 01x xxxx xxxx (11 رقمًا).
  if (!explicitInternational && /^01[0125]\d{8}$/.test(digits)) return `20${digits.slice(1)}`;
  // مصري بلا الصفر الأول: 1x xxxx xxxx (10 أرقام).
  if (!explicitInternational && /^1[0125]\d{8}$/.test(digits)) return `20${digits}`;

  return /^[1-9]\d{9,14}$/.test(digits) ? digits : null;
}

export const PHONE_ERROR = 'رقم الهاتف غير صالح (مثال: 01012345678 أو +966501234567)';

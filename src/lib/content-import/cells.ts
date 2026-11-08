/**
 * أدوات قراءة خلايا الملفات المرفوعة: كل خلية نص، وتُطبَّع هنا (أرقام عربية/هندية، فواصل الأسطر،
 * نعم/لا، الفئة العمرية، المحور) كي لا يتوقف الاستيراد على طريقة كتابة الخلية في Excel.
 */

export type Cells = Record<string, string>;

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** يحوّل الأرقام العربية/الفارسية إلى لاتينية. */
export function toLatinDigits(s: string): string {
  return s.replace(/[٠-٩۰-۹]/g, (c) => {
    const a = ARABIC_DIGITS.indexOf(c);
    return String(a >= 0 ? a : PERSIAN_DIGITS.indexOf(c));
  });
}

/** نص نظيف: NFC، أسطر موحّدة، بلا مسافات حواف، بلا محارف تحكم غير الأسطر. */
export function cleanText(v: unknown): string {
  if (v === null || v === undefined) return '';
  return String(v)
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F‎‏‪-‮]/g, '')
    .trim();
}

/** مفتاح مقارنة للنصوص: بلا تشكيل ولا تطويل ومسافات موحّدة (لمنع تكرار صف أعيد رفعه). */
export function normalizeForKey(s: string): string {
  return cleanText(s)
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/** أسطر القائمة: سطر لكل عنصر، بلا فارغ. */
export function toLines(s: string): string[] {
  return cleanText(s)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

export function fromLines(items: readonly string[]): string {
  return items.join('\n');
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };

const YES = new Set(['نعم', 'yes', 'true', '1', 'y', 'صح', 'مفعل', 'منشور']);
const NO = new Set(['لا', 'no', 'false', '0', 'n', 'خطأ', 'خطا', 'موقوف', 'مسودة']);

/** نعم/لا؛ الفارغ = null (أي «لم يُحدَّد»). */
export function parseYesNo(raw: string): Parsed<boolean | null> {
  const s = normalizeForKey(toLatinDigits(raw));
  if (s === '') return { ok: true, value: null };
  if (YES.has(s)) return { ok: true, value: true };
  if (NO.has(s)) return { ok: true, value: false };
  return { ok: false, message: 'اكتب «نعم» أو «لا»' };
}

export function yesNo(v: boolean): string {
  return v ? 'نعم' : 'لا';
}

export function parseIntCell(
  raw: string,
  min: number,
  max: number,
  what: string,
): Parsed<number | null> {
  const s = toLatinDigits(cleanText(raw));
  if (s === '') return { ok: true, value: null };
  if (!/^\d{1,9}$/.test(s)) return { ok: false, message: `${what}: اكتب رقمًا صحيحًا` };
  const n = Number(s);
  if (n < min || n > max) return { ok: false, message: `${what}: من ${min} إلى ${max}` };
  return { ok: true, value: n };
}

export const BANDS = ['6-9', '10-12', '13-15', '16-18'] as const;
export type Band = (typeof BANDS)[number];

/** «6-9» أو «٦–٩ سنوات» أو «6 إلى 9» ← '6-9'. التاريخ المحوَّل من Excel يُرفض بوضوح. */
export function parseBand(raw: string): Parsed<Band | null> {
  const s = toLatinDigits(cleanText(raw));
  if (s === '') return { ok: true, value: null };
  const nums = s.match(/\d+/g)?.map(Number) ?? [];
  if (nums.length === 2) {
    const hit = BANDS.find((b) => b === `${nums[0]}-${nums[1]}`);
    if (hit) return { ok: true, value: hit };
  }
  return { ok: false, message: 'الفئة العمرية: اختر 6-9 أو 10-12 أو 13-15 أو 16-18 (اكتبها نصًا)' };
}

export type DomainId = 'psychological' | 'social' | 'religious' | 'health' | 'personal';
export const DOMAIN_AR: Record<DomainId, string> = {
  psychological: 'نفسي',
  social: 'اجتماعي',
  religious: 'ديني',
  health: 'صحي',
  personal: 'شخصي',
};

/** يقبل التسمية العربية أو المعرّف الإنجليزي. */
export function parseEnum<T extends string>(
  raw: string,
  labels: Record<T, string>,
  what: string,
): Parsed<T | null> {
  const s = normalizeForKey(raw);
  if (s === '') return { ok: true, value: null };
  for (const id of Object.keys(labels) as T[]) {
    if (s === normalizeForKey(labels[id]) || s === id.toLowerCase()) return { ok: true, value: id };
  }
  return { ok: false, message: `${what}: اختر من القائمة (${Object.values(labels).join('، ')})` };
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** تاريخ بصيغة YYYY-MM-DD (أرقام عربية مقبولة)؛ الفارغ = null. */
export function parseIsoDate(raw: string, what: string): Parsed<string | null> {
  const s = toLatinDigits(cleanText(raw)).replaceAll('/', '-');
  if (s === '') return { ok: true, value: null };
  const m = ISO_DATE.exec(s);
  if (!m) return { ok: false, message: `${what}: اكتب التاريخ بصيغة 2027-03-15` };
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const at = new Date(Date.UTC(y, mo - 1, d));
  if (at.getUTCFullYear() !== y || at.getUTCMonth() !== mo - 1 || at.getUTCDate() !== d) {
    return { ok: false, message: `${what}: تاريخ غير موجود` };
  }
  return { ok: true, value: s };
}

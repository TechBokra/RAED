/** تنسيق التاريخ والوقت بتوقيت القاهرة (المواعيد كلها بتوقيت القاهرة مهما كان جهاز المستخدم). */
export function formatCairoDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

const CAIRO_DATE = new Intl.DateTimeFormat('ar-EG', {
  timeZone: 'Africa/Cairo',
  dateStyle: 'medium',
});

/** تاريخ فقط بتوقيت القاهرة («٤ نوفمبر ٢٠٢٦»)؛ فارغ إن كان النص غير صالح. */
export function formatCairoDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : CAIRO_DATE.format(d);
}

const CAIRO_WEEKDAY_DATE = new Intl.DateTimeFormat('ar-EG', {
  timeZone: 'Africa/Cairo',
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});
const CAIRO_WEEKDAY_DATETIME = new Intl.DateTimeFormat('ar-EG', {
  timeZone: 'Africa/Cairo',
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
const CAIRO_SHORT_DATE = new Intl.DateTimeFormat('ar-EG', {
  timeZone: 'Africa/Cairo',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

function viaFormat(f: Intl.DateTimeFormat, iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : f.format(d);
}

/** «الثلاثاء ١٠ نوفمبر ٢٠٢٦» بتوقيت القاهرة؛ فارغ إن كان النص غير صالح. */
export const formatCairoWeekdayDate = (iso: string): string => viaFormat(CAIRO_WEEKDAY_DATE, iso);

/** «الثلاثاء ١٠ نوفمبر ٢٠٢٦ في ٩:٠٠ م» بتوقيت القاهرة؛ فارغ إن كان النص غير صالح. */
export const formatCairoWeekdayDateTime = (iso: string): string =>
  viaFormat(CAIRO_WEEKDAY_DATETIME, iso);

/** «١٠ نوفمبر ٢٠٢٦» بشهر مختصر بتوقيت القاهرة؛ فارغ إن كان النص غير صالح. */
export const formatCairoShortDate = (iso: string): string => viaFormat(CAIRO_SHORT_DATE, iso);

const ARABIC_NUMBER = new Intl.NumberFormat('ar-EG');

/** عدد بأرقام عربية («١٢٣٤»). مُنسِّق واحد مشترك بدل إنشاء واحد في كل ملف. */
export const formatNumber = (n: number): string => ARABIC_NUMBER.format(n);

/** مبلغ بالجنيه المصري بأرقام عربية مفصولة. */
export function formatEgp(amount: number): string {
  return `${new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2 }).format(amount)} جنيه`;
}

/** الاسم الأول فقط (نقلل بيانات الطفل المعروضة لمن لا يحتاج اسمه الكامل). */
export function firstName(fullName: string | null | undefined): string {
  return (fullName ?? '').trim().split(/\s+/)[0] ?? '';
}

/** تاريخ فقط («7 نوفمبر») من YYYY-MM-DD أو ISO؛ يُقرأ كتاريخ تقويمي بلا إزاحة منطقة زمنية. */
export function formatDayMonth(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!m) return '';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
  }).format(d);
}

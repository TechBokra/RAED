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

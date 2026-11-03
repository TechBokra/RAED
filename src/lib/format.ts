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

/** مبلغ بالجنيه المصري بأرقام عربية مفصولة. */
export function formatEgp(amount: number): string {
  return `${new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2 }).format(amount)} جنيه`;
}

/** الاسم الأول فقط (نقلل بيانات الطفل المعروضة لمن لا يحتاج اسمه الكامل). */
export function firstName(fullName: string | null | undefined): string {
  return (fullName ?? '').trim().split(/\s+/)[0] ?? '';
}

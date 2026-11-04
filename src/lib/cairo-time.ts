/** الزمن بتوقيت القاهرة: كل مواعيد المنصة بتوقيت القاهرة مهما كان جهاز المستخدم (العرض في format.ts). */

/** تاريخ اليوم بتوقيت القاهرة بصيغة YYYY-MM-DD (المواعيد كلها بتوقيت القاهرة). */
export function cairoToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * يحوّل قيمة `datetime-local` (بلا منطقة زمنية، وتُدخَل بتوقيت القاهرة) إلى لحظة ISO بتوقيت UTC.
 * يراعي التوقيت الصيفي في مصر بحساب فرق التوقيت الفعلي عند تلك اللحظة، لا بقيمة ثابتة.
 * يرجع null لقيمة غير صالحة.
 */
export function cairoLocalToIso(local: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number) as [number, number, number, number, number];
  const asUtc = Date.UTC(y, mo - 1, d, h, mi);
  const probe = new Date(asUtc);
  if (
    probe.getUTCFullYear() !== y ||
    probe.getUTCMonth() !== mo - 1 ||
    probe.getUTCDate() !== d ||
    probe.getUTCHours() !== h ||
    probe.getUTCMinutes() !== mi
  ) {
    return null;
  }

  const offsetAt = (instant: number): number => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Cairo',
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).formatToParts(new Date(instant));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const shown = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
    return shown - Math.floor(instant / 60000) * 60000;
  };

  // أولًا نفترض أن الإدخال UTC فنحسب الفرق، ثم نعيد الحساب عند اللحظة المصحّحة (يغطي حدود التحويل الصيفي).
  const first = asUtc - offsetAt(asUtc);
  const second = asUtc - offsetAt(first);
  return new Date(second).toISOString();
}

/** لحظة ISO → قيمة `datetime-local` بتوقيت القاهرة (YYYY-MM-DDTHH:mm)، لتعبئة حقول التعديل. '' إن كانت فارغة أو فاسدة. */
export function isoToCairoLocal(iso: string | null): string {
  if (!iso) return '';
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return '';
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .formatToParts(at)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

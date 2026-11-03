/** قواعد خالصة (بلا قاعدة بيانات) تعرضها الواجهة؛ القاعدة هي المرجع النهائي عند الإرسال. */

export const MAX_FAMILY_CHANGES = 2;
const DAY_MS = 24 * 60 * 60 * 1000;
const OPEN_STATUSES: ReadonlySet<string> = new Set(['pending', 'scheduled', 'confirmed']);

/**
 * هل يمكن طلب تغيير الموعد الآن؟ تطابق قواعد القاعدة (24 ساعة، مرتان، طلب واحد معلّق)
 * لتعرض الواجهة السبب الصريح بدل زر معطّل بلا تفسير.
 */
export function changePolicy(
  s: { status: string; scheduledAt: string | null },
  hasPending: boolean,
  used: number,
  now: number = Date.now(),
): { canRequestChange: boolean; changeBlockedReason: string | null } {
  const block = (reason: string) => ({ canRequestChange: false, changeBlockedReason: reason });
  if (!OPEN_STATUSES.has(s.status) || !s.scheduledAt) {
    return block('لا يمكن تغيير موعد هذه الجلسة.');
  }
  if (hasPending) return block('لديك طلب تغيير موعد بانتظار القرار.');
  if (new Date(s.scheduledAt).getTime() - now < DAY_MS) {
    return block(
      'تغيير الموعد يتطلب قبل الجلسة بـ24 ساعة على الأقل. للظروف الطارئة تواصل مع الدعم.',
    );
  }
  if (used >= MAX_FAMILY_CHANGES) {
    return block('استُنفدت مرتا تغيير الموعد المتاحتان في هذا الاشتراك.');
  }
  return { canRequestChange: true, changeBlockedReason: null };
}

type Sortable = { status: string; severity: string; createdAt: string };

/** ترتيب البلاغات: غير المحلول قبل المحلول، والعاجل قبل العادي، والأقدم أولًا داخل غير المحلول. */
export function sortIncidents<T extends Sortable>(list: readonly T[]): T[] {
  const resolved = (i: Sortable) => (i.status === 'resolved' ? 1 : 0);
  const urgent = (i: Sortable) => (i.severity === 'urgent' ? 0 : 1);
  return [...list].sort((a, b) => {
    if (resolved(a) !== resolved(b)) return resolved(a) - resolved(b);
    if (resolved(a) === 0) {
      if (urgent(a) !== urgent(b)) return urgent(a) - urgent(b);
      return a.createdAt.localeCompare(b.createdAt);
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}

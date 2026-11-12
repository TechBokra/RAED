import type { Metadata } from 'next';

import {
  deleteRecordingAction,
  openRecordingAction,
  purgeNowAction,
  saveRecordingSettingsAction,
} from '@/actions/admin/recordings';
import { RecordingSettingsForm } from '@/components/admin/RecordingSettingsForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass, smallPrimaryButton, smallSecondaryButton } from '@/components/ui/styles';
import { getAdminRecordingsView } from '@/data/sessions/recording';
import { hasPermission, isSuperAdminUser, requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import { recordingNotice, retentionLabel } from '@/lib/recording/policy';

export const metadata: Metadata = { title: 'تسجيل الجلسات | إدارة رائد' };

const MESSAGES: Record<string, string> = {
  missing: 'التسجيل غير موجود أو ليس لجلسة من رائد.',
  failed: 'تعذّرت العملية. حاول مرة أخرى، وإن تكرر فراجع إعداد Daily.',
  forbidden: 'هذا الإجراء لمدير النظام وحده.',
};

type Props = { searchParams: Promise<{ e?: string; d?: string; p?: string }> };

function minutes(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 60))} د`;
}

export default async function RecordingsPage({ searchParams }: Props) {
  await requirePermission('canManageIncidents');
  const [{ e, d, p }, view, canSettings, superAdmin] = await Promise.all([
    searchParams,
    getAdminRecordingsView(),
    hasPermission('canManageSettings'),
    isSuperAdminUser(),
  ]);
  if (!view) return <LoadError what="التسجيلات" />;
  const { config, recordings } = view;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">تسجيل الجلسات</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          للأمان ومراجعة الشكاوى فقط، لفترة محددة. مغلق افتراضيًا، ولا يُسجَّل إلا لمن وافق ولي
          أمره. كل مشاهدة وكل حذف يُسجَّلان في سجل القرارات.
        </p>
      </div>

      {e && MESSAGES[e] ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {MESSAGES[e]}
        </p>
      ) : null}
      {d ? (
        <p role="status" className="rounded-xl bg-white px-4 py-3 text-sm">
          حُذف التسجيل وتُدوّن العملية في السجل.
        </p>
      ) : null}
      {p !== undefined ? (
        <p role="status" className="rounded-xl bg-white px-4 py-3 text-sm">
          انتهى الحذف: <span className="tabular-nums">{p}</span> تسجيلًا منتهيًا.
        </p>
      ) : null}

      <section aria-label="السياسة" className={`space-y-4 ${cardClass}`}>
        <h2 className="font-bold">السياسة</h2>
        {canSettings ? (
          <RecordingSettingsForm action={saveRecordingSettingsAction} value={config} />
        ) : (
          <p className="text-sm">
            {config.enabled ? 'مفتوح' : 'مغلق'} · مدة الحفظ {retentionLabel(config.retentionDays)}.
            (تعديلها يحتاج صلاحية الإعدادات.)
          </p>
        )}
        <p className="text-xs text-raed-green/70">
          ما يراه ولي الأمر والمدرب: «{recordingNotice(config.retentionDays)}»
        </p>
      </section>

      <section aria-label="التسجيلات" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold">التسجيلات المحفوظة</h2>
          {superAdmin ? (
            <form action={purgeNowAction}>
              <button type="submit" className={smallSecondaryButton}>
                احذف المنتهي الآن
              </button>
            </form>
          ) : null}
        </div>
        {recordings === null ? (
          <EmptyState>تعذّر الاتصال بـDaily أو المفتاح غير مضبوط في الخادم.</EmptyState>
        ) : recordings.length === 0 ? (
          <EmptyState>لا توجد تسجيلات محفوظة.</EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-raed-green/10 bg-white">
            <table className="w-full min-w-[40rem] text-start text-sm">
              <thead className="bg-raed-cream/60 text-xs">
                <tr>
                  <th className="px-4 py-3 text-start">الجلسة</th>
                  <th className="px-4 py-3 text-start">الطفل</th>
                  <th className="px-4 py-3 text-start">بدأ التسجيل</th>
                  <th className="px-4 py-3 text-start">المدة</th>
                  <th className="px-4 py-3 text-start">إجراء</th>
                </tr>
              </thead>
              <tbody>
                {recordings.map((r) => (
                  <tr key={r.id} className="border-t border-raed-green/10">
                    <td className="px-4 py-3 tabular-nums">{r.position ?? '—'}</td>
                    <td className="px-4 py-3">{r.childName ?? '—'}</td>
                    <td className="px-4 py-3">
                      {r.startedAt ? formatCairoDateTime(r.startedAt) : '—'}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{minutes(r.durationSeconds)}</td>
                    <td className="px-4 py-3">
                      {r.status === 'finished' ? (
                        <div className="flex flex-wrap gap-2">
                          <form action={openRecordingAction}>
                            <input type="hidden" name="recordingId" value={r.id} />
                            <button type="submit" className={smallPrimaryButton}>
                              مشاهدة (رابط ساعة)
                            </button>
                          </form>
                          {superAdmin ? (
                            <form action={deleteRecordingAction}>
                              <input type="hidden" name="recordingId" value={r.id} />
                              <button type="submit" className={smallSecondaryButton}>
                                حذف
                              </button>
                            </form>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-raed-green/70">قيد المعالجة</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

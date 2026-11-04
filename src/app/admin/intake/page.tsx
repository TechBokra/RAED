import type { Metadata } from 'next';

import { cancelIntroAction, scheduleIntroAction } from '@/actions/intake';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { ScheduleIntroForm } from '@/components/admin/ScheduleIntroForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getIntakeAdminData } from '@/data/admin-intake';
import { requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import { INTRO_STATUS_LABELS } from '@/lib/intake/schemas';
import { buildWhatsAppLink } from '@/lib/whatsapp';

export const metadata: Metadata = { title: 'الجلسات التعريفية | إدارة رائد' };

export default async function AdminIntakePage() {
  await requirePermission('canManageUsers');
  const data = await getIntakeAdminData();
  if (!data) return <LoadError what="الجلسات التعريفية" />;

  const waiting = data.intros.filter((i) => i.status === 'new').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">الجلسات التعريفية المجانية</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {waiting} طلب بانتظار الجدولة. الجلسة 20 دقيقة مع مدرب نشط، وتكلفتها ضمن تكلفة اكتساب
          العميل. بعدها يسجّل المدرب ملاحظاته ويُبلَّغ ولي الأمر.
        </p>
      </div>

      {data.intros.length === 0 ? (
        <EmptyState>لا طلبات بعد.</EmptyState>
      ) : (
        <div className="space-y-3">
          {data.intros.map((i) => (
            <article key={i.id} className={`${cardClass} space-y-3`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="font-bold">{i.childName}</p>
                <span className="rounded-full bg-raed-sand px-2.5 py-0.5 text-xs font-bold">
                  {INTRO_STATUS_LABELS[i.status]}
                </span>
                <span className="text-xs text-raed-green/70">
                  {i.hasAssessment ? 'الاستبيان مُرسل' : 'لا استبيان بعد'}
                  {i.hasObservation ? ' · ملاحظات المدرب مسجّلة' : ''}
                </span>
                <time className="ms-auto text-xs text-raed-green/60" dateTime={i.createdAt}>
                  {formatCairoDateTime(i.createdAt)}
                </time>
              </div>
              <p className="text-sm">
                ولي الأمر: <span className="font-semibold">{i.guardianName}</span>
                {i.guardianPhone ? (
                  <>
                    {' · '}
                    <a
                      href={buildWhatsAppLink(
                        i.guardianPhone,
                        'السلام عليكم، بخصوص الجلسة التعريفية في رائد.',
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="font-bold text-raed-orange hover:underline"
                    >
                      +{i.guardianPhone}
                    </a>
                  </>
                ) : null}
              </p>
              {i.note ? <p className="text-sm">ملاحظته: {i.note}</p> : null}
              {i.status === 'scheduled' && i.scheduledAt ? (
                <p className="text-sm">
                  {formatCairoDateTime(i.scheduledAt)} مع{' '}
                  <span className="font-semibold">{i.instructorName ?? '—'}</span>
                </p>
              ) : null}
              {i.status === 'new' || i.status === 'scheduled' ? (
                <div className="space-y-2">
                  <ScheduleIntroForm
                    action={scheduleIntroAction}
                    requestId={i.id}
                    instructors={data.instructors}
                    rescheduling={i.status === 'scheduled'}
                  />
                  <AdminActionForm
                    action={cancelIntroAction}
                    hidden={{ requestId: i.id }}
                    label="إلغاء الطلب"
                    tone="neutral"
                    confirmMessage="سيُبلَّغ ولي الأمر بالإلغاء. متابعة؟"
                  />
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

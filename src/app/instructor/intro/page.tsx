import type { Metadata } from 'next';
import Link from 'next/link';

import { submitCoachObservationAction } from '@/actions/intake';
import { CoachObservationForm } from '@/components/forms/CoachObservationForm';
import { IntakeSummary } from '@/components/intake/IntakeSummary';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getInstructorIntros } from '@/data/instructor-intro';
import { formatCairoDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'الجلسات التعريفية | رائد' };

export default async function InstructorIntroPage() {
  const intros = await getInstructorIntros();
  if (!intros) return <LoadError what="الجلسات التعريفية" />;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/instructor"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← جلساتي
        </Link>
        <h1 className="mt-2 text-2xl font-bold">الجلسات التعريفية</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          جلسة مجانية 20 دقيقة. راجع استبيان ولي الأمر قبلها، ثم سجّل ملاحظاتك بعدها. النتائج
          اقتراحات لك وللإدارة فقط ولا تحدّد المسار.
        </p>
      </div>

      {intros.length === 0 ? (
        <EmptyState>لا جلسات تعريفية مسندة إليك الآن.</EmptyState>
      ) : (
        intros.map((i) => (
          <article key={i.id} className={`${cardClass} space-y-4`}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="text-lg font-bold">{i.childFirstName}</p>
              <span className="text-sm text-raed-green/70">
                {formatCairoDateTime(i.scheduledAt)}
              </span>
              {i.meetingUrl ? (
                <a
                  href={i.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-bold text-raed-orange-deep hover:underline"
                >
                  رابط الجلسة
                </a>
              ) : null}
            </div>

            <section aria-label="استبيان ولي الأمر" className="space-y-2">
              <h2 className="font-bold">استبيان ولي الأمر</h2>
              <IntakeSummary assessment={i.assessment} />
            </section>

            <section aria-label="ملاحظاتك" className="space-y-2">
              <h2 className="font-bold">ملاحظاتك الأولية</h2>
              {i.due ? (
                <CoachObservationForm
                  action={submitCoachObservationAction}
                  introId={i.id}
                  initial={i.observation}
                />
              ) : (
                <p className="text-sm text-raed-green/70">تُفتح الملاحظات عند موعد الجلسة.</p>
              )}
            </section>
          </article>
        ))
      )}
    </div>
  );
}

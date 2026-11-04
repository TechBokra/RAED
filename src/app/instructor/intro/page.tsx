import type { Metadata } from 'next';
import Link from 'next/link';

import { submitCoachObservationAction } from '@/actions/intake';
import { CoachObservationForm } from '@/components/forms/CoachObservationForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getInstructorIntros } from '@/data/instructor-intro';
import { formatCairoDateTime } from '@/lib/format';
import { INTAKE_DOMAINS, PARENT_ITEMS, PARENT_SCALE } from '@/lib/intake/questionnaire';
import { BAND_LABELS, scoreParentRatings, suggestStartDomains } from '@/lib/intake/scoring';
import { DOMAIN_LABELS } from '@/lib/labels';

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
        intros.map((i) => {
          const scores = i.assessment ? scoreParentRatings(i.assessment.ratings) : [];
          const suggested = suggestStartDomains(scores);
          return (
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
                {!i.assessment ? (
                  <p className="text-sm text-raed-green/70">لم يُرسل ولي الأمر الاستبيان بعد.</p>
                ) : (
                  <>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {scores.map((s) => (
                        <li key={s.domain} className="rounded-lg bg-raed-cream px-3 py-2 text-sm">
                          <span className="font-semibold">{DOMAIN_LABELS[s.domain]}</span>:{' '}
                          <span className="tabular-nums">{s.average}</span> من 4 ·{' '}
                          {BAND_LABELS[s.band]}
                        </li>
                      ))}
                    </ul>
                    {suggested.length > 0 ? (
                      <p className="text-sm">
                        اقتراح البداية (للمراجعة فقط):{' '}
                        <span className="font-bold">
                          {suggested.map((d) => DOMAIN_LABELS[d]).join(' ثم ')}
                        </span>
                      </p>
                    ) : null}
                    {i.assessment.goals ? (
                      <p className="text-sm">الأهداف: {i.assessment.goals}</p>
                    ) : null}
                    {i.assessment.concerns ? (
                      <p className="text-sm">التحديات: {i.assessment.concerns}</p>
                    ) : null}
                    {i.assessment.strengths ? (
                      <p className="text-sm">يتميز بـ: {i.assessment.strengths}</p>
                    ) : null}
                    <details className="text-sm">
                      <summary className="cursor-pointer font-semibold text-raed-orange">
                        كل الإجابات
                      </summary>
                      <ul className="mt-2 space-y-1">
                        {INTAKE_DOMAINS.flatMap((d) =>
                          PARENT_ITEMS.filter((p) => p.domain === d).map((p) => (
                            <li key={p.id}>
                              {p.text} —{' '}
                              <span className="font-bold">
                                {PARENT_SCALE.find((s) => s.value === i.assessment?.ratings[p.id])
                                  ?.label ?? '—'}
                              </span>
                            </li>
                          )),
                        )}
                      </ul>
                    </details>
                  </>
                )}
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
          );
        })
      )}
    </div>
  );
}

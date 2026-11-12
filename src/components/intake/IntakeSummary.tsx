import { INTAKE_DOMAINS, PARENT_ITEMS, PARENT_SCALE } from '@/lib/intake/questionnaire';
import { BAND_LABELS, scoreParentRatings, suggestStartDomains } from '@/lib/intake/scoring';
import { DOMAIN_LABELS } from '@/lib/labels';

export type IntakeSummaryData = {
  ratings: Record<string, number>;
  goals: string | null;
  concerns: string | null;
  strengths: string | null;
};

/**
 * ملخص استبيان ولي الأمر للمدرب: متوسط كل محور وتقديره، واقتراح البداية (للمراجعة فقط)،
 * ونصوص ولي الأمر، وكل الإجابات قابلة للفتح. مشترك بين صفحة الجلسة التعريفية وصفحة جلسة الطفل.
 */
export function IntakeSummary({ assessment }: { assessment: IntakeSummaryData | null }) {
  if (!assessment) {
    return <p className="text-sm text-raed-green/70">لم يُرسل ولي الأمر الاستبيان بعد.</p>;
  }
  const scores = scoreParentRatings(assessment.ratings);
  const suggested = suggestStartDomains(scores);
  return (
    <>
      <ul className="grid gap-2 sm:grid-cols-2">
        {scores.map((s) => (
          <li key={s.domain} className="rounded-lg bg-raed-cream px-3 py-2 text-sm">
            <span className="font-semibold">{DOMAIN_LABELS[s.domain]}</span>:{' '}
            <span className="tabular-nums">{s.average}</span> من 4 · {BAND_LABELS[s.band]}
          </li>
        ))}
      </ul>
      {suggested.length > 0 ? (
        <p className="text-sm">
          اقتراح البداية (للمراجعة فقط):{' '}
          <span className="font-bold">{suggested.map((d) => DOMAIN_LABELS[d]).join(' ثم ')}</span>
        </p>
      ) : null}
      {assessment.goals ? <p className="text-sm">الأهداف: {assessment.goals}</p> : null}
      {assessment.concerns ? <p className="text-sm">التحديات: {assessment.concerns}</p> : null}
      {assessment.strengths ? <p className="text-sm">يتميز بـ: {assessment.strengths}</p> : null}
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-raed-orange-deep">
          كل الإجابات
        </summary>
        <ul className="mt-2 space-y-1">
          {INTAKE_DOMAINS.flatMap((d) =>
            PARENT_ITEMS.filter((p) => p.domain === d).map((p) => (
              <li key={p.id}>
                {p.text} —{' '}
                <span className="font-bold">
                  {PARENT_SCALE.find((s) => s.value === assessment.ratings[p.id])?.label ?? '—'}
                </span>
              </li>
            )),
          )}
        </ul>
      </details>
    </>
  );
}

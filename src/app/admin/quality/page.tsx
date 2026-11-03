import type { Metadata } from 'next';
import { addQaReviewAction } from '@/actions/admin-quality';
import { QaReviewForm } from '@/components/admin/QaReviewForm';
import { getQualityOverview } from '@/data/admin-quality';
import { requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import { ROLE_BY_PARTY } from '@/lib/labels';
import { OBJECTIVES_LABELS, PARTICIPATION_LABELS } from '@/lib/instructor/schemas';

export const metadata: Metadata = { title: 'الجودة والتقييمات | إدارة رائد' };

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-raed-green/10 bg-white p-5">
      <p className="text-sm text-raed-green/70">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
      {note ? <p className="mt-1 text-xs text-raed-green/60">{note}</p> : null}
    </div>
  );
}

const dash = '—';
const fmt = (n: number | null, suffix = '') => (n === null ? dash : `${n}${suffix}`);

export default async function QualityPage() {
  await requirePermission('canReviewQuality');
  const q = await getQualityOverview();

  if (!q) {
    return (
      <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
        تعذّر تحميل بيانات الجودة الآن. حدّث الصفحة بعد قليل.
      </p>
    );
  }

  const noData = q.completedSessions === 0 && q.feedback.count === 0;

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-bold">الجودة والتقييمات</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          أرقام حقيقية من الجلسات المنفذة. لا تظهر نسب قبل وجود بيانات (تعرض «—»).
        </p>
      </div>

      <section aria-label="الأرقام" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="جلسات مكتملة" value={String(q.completedSessions)} />
        <Stat
          label="نسبة حضور الأطفال"
          value={fmt(q.attendancePct, '%')}
          note={`من ${q.reportsCount} تقرير`}
        />
        <Stat label="تقييمات الأسر" value={String(q.feedback.count)} />
        <Stat label="متوسط الفهم (من 5)" value={fmt(q.feedback.avgUnderstanding)} />
        <Stat label="متوسط الراحة (من 5)" value={fmt(q.feedback.avgComfort)} />
        <Stat label="يرغبون بالمتابعة" value={fmt(q.feedback.wantsContinuePct, '%')} />
      </section>

      {noData ? (
        <p className="rounded-xl bg-white px-4 py-6 text-center text-raed-green/70">
          لا جلسات مكتملة بعد. ستظهر هنا العينات والتقييمات بعد أول الجلسات.
        </p>
      ) : null}

      <section aria-label="عينات للمراجعة" className="space-y-4">
        <h2 className="text-lg font-bold">عينات جلسات للمراجعة</h2>
        {q.samples.length === 0 ? (
          <p className="rounded-xl bg-white px-4 py-5 text-raed-green/70">
            لا جلسات مكتملة بانتظار مراجعة جودة.
          </p>
        ) : (
          <ul className="space-y-4">
            {q.samples.map((s) => (
              <li
                key={s.id}
                className="space-y-3 rounded-2xl border border-raed-green/10 bg-white p-5"
              >
                <p className="font-bold">
                  {s.childFirstName} · الجلسة <span className="tabular-nums">{s.position}</span>
                  {s.scheduledAt ? ` · ${formatCairoDateTime(s.scheduledAt)}` : ''}
                </p>
                {s.attendance ? (
                  <dl className="grid gap-1 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="inline font-semibold">الحضور: </dt>
                      <dd className="inline">{s.attendance === 'present' ? 'حضر' : 'لم يحضر'}</dd>
                    </div>
                    {s.participation ? (
                      <div>
                        <dt className="inline font-semibold">التفاعل: </dt>
                        <dd className="inline">
                          {PARTICIPATION_LABELS[s.participation - 1] ?? s.participation}
                        </dd>
                      </div>
                    ) : null}
                    {s.objectivesMet ? (
                      <div>
                        <dt className="inline font-semibold">الأهداف: </dt>
                        <dd className="inline">
                          {OBJECTIVES_LABELS[s.objectivesMet as keyof typeof OBJECTIVES_LABELS] ??
                            s.objectivesMet}
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                ) : (
                  <p className="text-sm text-raed-orange">لا تقرير مدرب لهذه الجلسة.</p>
                )}
                {s.summary ? (
                  <p className="whitespace-pre-wrap text-sm">
                    <span className="font-semibold">الملخص: </span>
                    {s.summary}
                  </p>
                ) : null}
                {s.homeRecommendation ? (
                  <p className="whitespace-pre-wrap text-sm">
                    <span className="font-semibold">توصية المنزل: </span>
                    {s.homeRecommendation}
                  </p>
                ) : null}
                <div className="border-t border-raed-green/10 pt-3">
                  <QaReviewForm action={addQaReviewAction} sessionId={s.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="مراجعات سابقة" className="space-y-3">
        <h2 className="text-lg font-bold">آخر مراجعات الجودة</h2>
        {q.reviews.length === 0 ? (
          <p className="rounded-xl bg-white px-4 py-5 text-raed-green/70">لا مراجعات بعد.</p>
        ) : (
          <ul className="space-y-2">
            {q.reviews.map((r) => (
              <li key={r.id} className="rounded-xl bg-white px-4 py-3 text-sm">
                <p>
                  {r.childFirstName} · الجلسة{' '}
                  <span className="tabular-nums">{r.sessionPosition}</span> · التقييم{' '}
                  <span className="font-bold tabular-nums">{r.score}</span>/5 ·{' '}
                  {formatCairoDateTime(r.createdAt)}
                </p>
                {r.notes ? <p className="mt-1 whitespace-pre-wrap">{r.notes}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="آخر تقييمات الأسر" className="space-y-3">
        <h2 className="text-lg font-bold">آخر تقييمات الأسر</h2>
        {q.recentFeedback.length === 0 ? (
          <p className="rounded-xl bg-white px-4 py-5 text-raed-green/70">لا تقييمات بعد.</p>
        ) : (
          <ul className="space-y-2">
            {q.recentFeedback.map((f) => (
              <li key={f.id} className="rounded-xl bg-white px-4 py-3 text-sm">
                <p>
                  {f.childFirstName} · الجلسة{' '}
                  <span className="tabular-nums">{f.sessionPosition}</span> ·{' '}
                  {ROLE_BY_PARTY[f.fromRole] ?? f.fromRole} · فهم{' '}
                  <span className="tabular-nums">{f.understanding}</span>/5 · راحة{' '}
                  <span className="tabular-nums">{f.comfort}</span>/5 ·{' '}
                  {f.wantsToContinue ? 'يرغب بالمتابعة' : 'لا يرغب بالمتابعة'}
                </p>
                {f.comment ? <p className="mt-1 whitespace-pre-wrap">{f.comment}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

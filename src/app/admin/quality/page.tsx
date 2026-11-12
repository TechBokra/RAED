import type { Metadata } from 'next';

import {
  addQaReviewAction,
  decideSessionSwapAction,
  recordNoShowAction,
  saveAdaptationSettingAction,
  saveSupervisionAction,
  setAbsenceJustifiedAction,
} from '@/actions/admin/quality';
import { AdaptationSettingForm } from '@/components/admin/AdaptationSettingForm';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { NoShowForm } from '@/components/admin/NoShowForm';
import { QaReviewForm } from '@/components/admin/QaReviewForm';
import { StatCard } from '@/components/admin/StatCard';
import { SupervisionForm } from '@/components/admin/SupervisionForm';
import { SwapDecisionForm } from '@/components/admin/SwapDecisionForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getQualityOverview, getSupervisionData } from '@/data/admin/quality';
import { getAdaptationMaxPercent, getPendingSwaps } from '@/data/sessions/session-adaptation';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { SWAP_KIND_LABELS } from '@/lib/curriculum/adaptation';
import { formatCairoDateTime } from '@/lib/format';
import { OBJECTIVES_LABELS, PARTICIPATION_LABELS } from '@/lib/instructor/schemas';
import { ROLE_BY_PARTY } from '@/lib/labels';
import { ABSENCE_KIND_LABELS, trainerNeedsAttention } from '@/lib/quality/supervision';

export const metadata: Metadata = { title: 'الجودة والتقييمات | إدارة رائد' };

const dash = '—';
const fmt = (n: number | null, suffix = '') => (n === null ? dash : `${n}${suffix}`);

export default async function QualityPage() {
  await requirePermission('canReviewQuality');
  const [q, sup, swaps, maxPercent, canSettings, canInstructors] = await Promise.all([
    getQualityOverview(),
    getSupervisionData(),
    getPendingSwaps(),
    getAdaptationMaxPercent(),
    hasPermission('canManageSettings'),
    hasPermission('canManageInstructors'),
  ]);

  if (!q) {
    return <LoadError what="بيانات الجودة" />;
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
        <StatCard label="جلسات مكتملة" value={String(q.completedSessions)} />
        <StatCard
          label="نسبة حضور الأطفال"
          value={fmt(q.attendancePct, '%')}
          note={`من ${q.reportsCount} تقرير`}
        />
        <StatCard label="تقييمات الأسر" value={String(q.feedback.count)} />
        <StatCard label="متوسط الفهم (من 5)" value={fmt(q.feedback.avgUnderstanding)} />
        <StatCard label="متوسط الراحة (من 5)" value={fmt(q.feedback.avgComfort)} />
        <StatCard label="يرغبون بالمتابعة" value={fmt(q.feedback.wantsContinuePct, '%')} />
      </section>

      <section aria-label="الإشراف على المدربين" className="space-y-4">
        <h2 className="text-lg font-bold">الإشراف على المدربين</h2>
        {sup ? (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard label="مدربون فعّالون" value={String(sup.overview.trainers)} />
              <StatCard
                label="مشرفو الجودة"
                value={String(sup.overview.supervisors)}
                note={`المطلوب ${sup.overview.supervisorsNeeded} (مشرف لكل ${sup.overview.config.traineesPerSupervisor} مدربين)`}
              />
              <StatCard
                label="مدربون يحتاجون متابعة"
                value={String(sup.overview.rows.filter(trainerNeedsAttention).length)}
              />
            </div>
            {sup.overview.supervisors < sup.overview.supervisorsNeeded ? (
              <p className="rounded-xl bg-raed-orange/10 p-3 text-sm font-semibold text-raed-orange-deep">
                عدد المشرفين أقل من المطلوب بالنسبة المعتمدة.
              </p>
            ) : null}
            <p className="text-sm text-raed-green/70">
              القاعدة: مراجعة جلسة واحدة على الأقل من كل مدرب في أول{' '}
              <span className="tabular-nums">{sup.overview.config.firstSessionsReviewed}</span>{' '}
              جلسات له، ثم عينة{' '}
              <span className="tabular-nums">{sup.overview.config.samplePercent}%</span> من جلساته
              اللاحقة.
            </p>
            {sup.overview.rows.length === 0 ? (
              <EmptyState align="start">لا مدربين فعّالين بعد.</EmptyState>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-raed-green/10 bg-white">
                <table className="w-full min-w-[40rem] text-sm">
                  <thead className="bg-raed-sand/40 text-start">
                    <tr>
                      <th className="px-3 py-2 text-start">المدرب</th>
                      <th className="px-3 py-2 text-start">جلسات مكتملة</th>
                      <th className="px-3 py-2 text-start">مراجَعة</th>
                      <th className="px-3 py-2 text-start">أول الجلسات</th>
                      <th className="px-3 py-2 text-start">عينة مستحقة</th>
                      <th className="px-3 py-2 text-start">غياب الشهر (غير مبرَّر)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sup.overview.rows.map((r) => (
                      <tr
                        key={r.id}
                        className={`border-t border-raed-green/10 ${
                          trainerNeedsAttention(r) ? 'bg-raed-orange/5' : ''
                        }`}
                      >
                        <td className="px-3 py-2 font-semibold">{r.name}</td>
                        <td className="px-3 py-2 tabular-nums">{r.completed}</td>
                        <td className="px-3 py-2 tabular-nums">{r.reviewedTotal}</td>
                        <td className="px-3 py-2">
                          {r.needsFirstReview ? (
                            <span className="font-bold text-raed-orange-deep">لم تُراجَع</span>
                          ) : (
                            'تمت أو لا جلسات'
                          )}
                        </td>
                        <td className="px-3 py-2 tabular-nums">{r.sampleOwed}</td>
                        <td className="px-3 py-2 tabular-nums">
                          {r.absencesMonth} ({r.unjustifiedMonth})
                          {r.unjustifiedMonth >= 2 ? (
                            <span className="ms-1 font-bold text-raed-orange-deep">مراجعة</span>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {canSettings ? (
              <div className="rounded-2xl border border-raed-green/10 bg-white p-5">
                <h3 className="mb-3 font-bold">ضبط الإشراف</h3>
                <SupervisionForm action={saveSupervisionAction} value={sup.overview.config} />
              </div>
            ) : null}
          </>
        ) : (
          <LoadError what="مؤشرات الإشراف" />
        )}
      </section>

      <section aria-label="تكييف الجلسات" className="space-y-4">
        <h2 className="text-lg font-bold">اقتراحات تكييف الجلسات</h2>
        <p className="text-sm text-raed-green/70">
          يقترح المدرب جلسة أنسب للطفل من المحور نفسه (استبدال أو تبديل موضع). الاعتماد يطبّق
          التغيير فورًا ويُشعر المدرب والأسرة؛ والرفض يحتاج سببًا يصل المدرب. السقف الحالي{' '}
          {maxPercent}% من جلسات الخطة.
        </p>
        {swaps === null ? <LoadError what="اقتراحات التكييف" /> : null}
        {swaps && swaps.length === 0 ? (
          <EmptyState align="start">لا اقتراحات تكييف معلّقة.</EmptyState>
        ) : null}
        {swaps && swaps.length > 0 ? (
          <ul className="space-y-3">
            {swaps.map((w) => (
              <li
                key={w.id}
                className="space-y-2 rounded-2xl border border-raed-green/10 bg-white p-5 text-sm"
              >
                <p className="font-semibold">
                  {w.instructorName} · الجلسة <span className="tabular-nums">{w.position}</span>
                  {w.planName ? ` · ${w.planName}` : ''} · {SWAP_KIND_LABELS[w.kind]}
                </p>
                <p>
                  من «{w.fromTitle}» إلى «{w.toTitle}».
                </p>
                <p className="text-raed-green/80">
                  هدف الحالية: {w.fromGoal}
                  <br />
                  هدف البديلة: {w.toGoal}
                </p>
                <p className="whitespace-pre-wrap">
                  <span className="font-semibold">السبب: </span>
                  {w.reason}
                </p>
                <p className="text-xs text-raed-green/70">
                  رصيد تكييف الخطة: <span className="tabular-nums">{w.used}</span> من{' '}
                  <span className="tabular-nums">{w.cap}</span> · {formatCairoDateTime(w.createdAt)}
                </p>
                <SwapDecisionForm action={decideSessionSwapAction} requestId={w.id} />
              </li>
            ))}
          </ul>
        ) : null}
        {canSettings ? (
          <div className="rounded-2xl border border-raed-green/10 bg-white p-5">
            <h3 className="mb-3 font-bold">ضبط نسبة التكييف</h3>
            <AdaptationSettingForm action={saveAdaptationSettingAction} value={maxPercent} />
          </div>
        ) : null}
      </section>

      <section aria-label="غياب المدربين" className="space-y-4">
        <h2 className="text-lg font-bold">غياب المدربين وإلغاء الجلسات</h2>
        <p className="text-sm text-raed-green/70">
          إلغاء المدرب قبل 24 ساعة مبرَّر، وما دونه أو عدم الحضور غير مبرَّر ما لم تبرّره الإدارة.
          في كل الحالات تُؤجَّل الجلسة وما بعدها فلا يخسر الطفل جلسة.
        </p>
        {sup && sup.overdue.length > 0 ? (
          <div className="space-y-2">
            <h3 className="text-sm font-bold">جلسات فات موعدها دون تقرير</h3>
            <ul className="space-y-2">
              {sup.overdue.map((o) => (
                <li key={o.id} className="space-y-2 rounded-xl bg-white px-4 py-3 text-sm">
                  <p>
                    {o.instructorName} · {o.childFirstName} · الجلسة{' '}
                    <span className="tabular-nums">{o.position}</span> ·{' '}
                    {formatCairoDateTime(o.scheduledAt)}
                  </p>
                  {canInstructors ? (
                    <NoShowForm action={recordNoShowAction} sessionId={o.id} />
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {sup && sup.absences.length === 0 ? (
          <EmptyState align="start">لا غياب مسجّل للمدربين.</EmptyState>
        ) : null}
        {sup && sup.absences.length > 0 ? (
          <ul className="space-y-2">
            {sup.absences.map((a) => (
              <li key={a.id} className="space-y-2 rounded-xl bg-white px-4 py-3 text-sm">
                <p>
                  <span className="font-semibold">{a.instructorName}</span> ·{' '}
                  {ABSENCE_KIND_LABELS[a.kind]} · موعد الجلسة{' '}
                  {formatCairoDateTime(a.originalScheduledAt)} ·{' '}
                  <span
                    className={a.justified ? 'text-raed-green' : 'font-bold text-raed-orange-deep'}
                  >
                    {a.justified ? 'مبرَّر' : 'غير مبرَّر'}
                  </span>
                </p>
                <p className="whitespace-pre-wrap text-raed-green/80">{a.reason}</p>
                {canInstructors ? (
                  <AdminActionForm
                    action={setAbsenceJustifiedAction}
                    hidden={{ absenceId: a.id, justified: a.justified ? 'false' : 'true' }}
                    label={a.justified ? 'سحب التبرير' : 'تبرير الغياب'}
                    tone="neutral"
                  />
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {noData ? (
        <EmptyState>لا جلسات مكتملة بعد. ستظهر هنا العينات والتقييمات بعد أول الجلسات.</EmptyState>
      ) : null}

      <section aria-label="عينات للمراجعة" className="space-y-4">
        <h2 className="text-lg font-bold">عينات جلسات للمراجعة</h2>
        {q.samples.length === 0 ? (
          <EmptyState align="start">لا جلسات مكتملة بانتظار مراجعة جودة.</EmptyState>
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
                  <p className="text-sm text-raed-orange-deep">لا تقرير مدرب لهذه الجلسة.</p>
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
          <EmptyState align="start">لا مراجعات بعد.</EmptyState>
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
          <EmptyState align="start">لا تقييمات بعد.</EmptyState>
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

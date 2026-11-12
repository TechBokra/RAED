import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import {
  cancelSessionByInstructorAction,
  cancelSessionSwapAction,
  requestSessionSwapAction,
} from '@/actions/instructor';
import { reportIncidentAction, requestSessionChangeAction } from '@/actions/session-support';
import { IntakeSummary } from '@/components/intake/IntakeSummary';
import { MeasurementCard } from '@/components/measurement/MeasurementCard';
import { ChangeRequestForm } from '@/components/support/ChangeRequestForm';
import { IncidentForm } from '@/components/support/IncidentForm';
import { CancelSessionForm } from '@/components/trainer/CancelSessionForm';
import { CancelSwapForm } from '@/components/trainer/CancelSwapForm';
import { SwapRequestForm } from '@/components/trainer/SwapRequestForm';
import { LoadError } from '@/components/ui/PageStates';
import { secondaryButton } from '@/components/ui/styles';
import { cardClass } from '@/components/ui/styles';
import { getChildIntakeForInstructor } from '@/data/instructor/child';
import { cancelMode, getSessionForReport } from '@/data/instructor/dashboard';
import { getSwapPanel } from '@/data/sessions/session-adaptation';
import { SWAP_KIND_LABELS, SWAP_STATUS_LABELS } from '@/lib/curriculum/adaptation';
import { formatCairoDateTime } from '@/lib/format';
import { isUuid } from '@/lib/ids';

export const metadata: Metadata = { title: 'الجلسة | رائد' };

type Props = { params: Promise<{ id: string }> };

const card = `space-y-3 ${cardClass}`;

export default async function InstructorSessionPage({ params }: Props) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const s = await getSessionForReport(id);
  if (!s) notFound();
  const cancel = cancelMode(s);
  const [intake, swap] = await Promise.all([
    s.childId ? getChildIntakeForInstructor(s.childId) : null,
    getSwapPanel(s.id),
  ]);

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <p className="text-sm">
        <Link href="/instructor" className="font-semibold text-raed-orange-deep hover:underline">
          ← جلساتي
        </Link>
      </p>
      <MeasurementCard enrollmentId={s.enrollmentId} />
      <header>
        <h1 className="text-2xl font-bold">
          {s.childFirstName} · الجلسة <span className="tabular-nums">{s.position}</span>
        </h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {s.title} · {formatCairoDateTime(s.scheduledAt)}
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <Link
            href={`/session/${s.id}`}
            className="rounded-xl bg-raed-green px-5 py-2.5 text-sm font-bold text-white hover:bg-raed-green-light"
          >
            صفحة دخول الجلسة
          </Link>
          <Link href={`/instructor/sessions/${s.id}/report`} className={secondaryButton}>
            تقرير الجلسة
          </Link>
        </div>
      </header>

      <section aria-label="ملف الطفل" className={card}>
        <h2 className="font-bold">ملف الطفل</h2>
        <p className="text-sm text-raed-green/70">
          {s.childAge !== null ? `العمر: ${s.childAge} سنوات. ` : ''}
          من استبيان ولي الأمر؛ اقتراحات تعينك على التحضير ولا تحدّد المسار ولا تُعدّ تشخيصًا.
        </p>
        {intake ? (
          <IntakeSummary assessment={intake.assessment} />
        ) : (
          <LoadError what="استبيان ولي الأمر" />
        )}
      </section>

      <section aria-label="تكييف الجلسة" className={card}>
        <h2 className="font-bold">تكييف الجلسة لهذا الطفل</h2>
        <p className="text-sm text-raed-green/70">
          هدف الجلسة ونشاطها الأساسي ثابتان، ولك أن تكيّف الأمثلة والنقاش داخلها وتسجّل ذلك في
          التقرير. وإن رأيت أن جلسة أخرى من المحور نفسه أنسب للطفل الآن فاقترحها هنا؛ تنفذ بموافقة
          مشرف الجودة، ويرى ولي الأمر السبب.
        </p>
        {swap ? (
          <>
            <p className="text-sm">
              رصيد تكييف الخطة:{' '}
              <span className="font-bold tabular-nums">
                {swap.used} من {swap.cap}
              </span>
            </p>
            {swap.requests.length > 0 ? (
              <ul className="space-y-2">
                {swap.requests.map((r) => (
                  <li key={r.id} className="space-y-1 rounded-xl bg-raed-sand/40 px-3 py-2 text-sm">
                    <p>
                      <span className="font-semibold">{SWAP_STATUS_LABELS[r.status]}</span> ·{' '}
                      {SWAP_KIND_LABELS[r.kind]} ← «{r.toTitle}» ·{' '}
                      {formatCairoDateTime(r.createdAt)}
                    </p>
                    <p className="whitespace-pre-wrap text-raed-green/80">{r.reason}</p>
                    {r.decisionNote ? (
                      <p className="whitespace-pre-wrap text-raed-green/80">
                        ملاحظة المشرف: {r.decisionNote}
                      </p>
                    ) : null}
                    {r.status === 'pending' ? (
                      <CancelSwapForm action={cancelSessionSwapAction} requestId={r.id} />
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {swap.canRequest && !swap.requests.some((r) => r.status === 'pending') ? (
              swap.cap === 0 ? (
                <p className="text-sm text-raed-green/70">استبدال الجلسات غير متاح لهذه الخطة.</p>
              ) : (
                <SwapRequestForm
                  action={requestSessionSwapAction}
                  sessionId={s.id}
                  options={swap.options}
                />
              )
            ) : null}
          </>
        ) : (
          <LoadError what="بدائل الجلسة" />
        )}
      </section>

      <section aria-label="طلب تغيير الموعد" className={card}>
        <h2 className="font-bold">طلب تغيير الموعد</h2>
        <p className="text-sm text-raed-green/70">
          يصل الطلب للإدارة وتقرر بعد التحقق من تعارض مواعيدك. يلزم قبل الجلسة بـ24 ساعة على الأقل.
        </p>
        <ChangeRequestForm action={requestSessionChangeAction} sessionId={s.id} />
      </section>

      {cancel ? (
        <section aria-label="إلغاء الجلسة" className={card}>
          <h2 className="font-bold">إلغاء الجلسة</h2>
          <p className="text-sm text-raed-green/70">
            للظرف الذي يمنعك من الحضور. الإلغاء قبل 24 ساعة على الأقل مبرَّر. وفي الحالتين تُؤجَّل
            الجلسة وما بعدها فلا يخسر الطفل شيئًا وتُشعَر أسرته. غيابان غير مبرَّرين في الشهر
            يستدعيان مراجعة المشرف.
          </p>
          <CancelSessionForm
            action={cancelSessionByInstructorAction}
            sessionId={s.id}
            lateWarning={cancel === 'late'}
          />
        </section>
      ) : null}

      <section aria-label="إبلاغ عن مشكلة" className={card}>
        <h2 className="font-bold">الإبلاغ عن مشكلة</h2>
        <p className="text-sm text-raed-green/70">
          أي قلق على سلامة الطفل أو راحته النفسية يصل للإدارة بصفة عاجلة. اكتب ما لاحظته كوقائع دون
          تشخيص أو استنتاج.
        </p>
        <IncidentForm action={reportIncidentAction} sessionId={s.id} />
      </section>
    </div>
  );
}

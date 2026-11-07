import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { cancelSessionByInstructorAction } from '@/actions/instructor';
import { reportIncidentAction, requestSessionChangeAction } from '@/actions/session-support';
import { IntakeSummary } from '@/components/intake/IntakeSummary';
import { ChangeRequestForm } from '@/components/support/ChangeRequestForm';
import { IncidentForm } from '@/components/support/IncidentForm';
import { CancelSessionForm } from '@/components/trainer/CancelSessionForm';
import { LoadError } from '@/components/ui/PageStates';
import { secondaryButton } from '@/components/ui/styles';
import { cardClass } from '@/components/ui/styles';
import { getChildIntakeForInstructor } from '@/data/instructor-child';
import { cancelMode, getSessionForReport } from '@/data/instructor-dashboard';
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
  const intake = s.childId ? await getChildIntakeForInstructor(s.childId) : null;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <p className="text-sm">
        <Link href="/instructor" className="font-semibold text-raed-orange hover:underline">
          ← جلساتي
        </Link>
      </p>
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

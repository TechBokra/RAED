import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { reportIncidentAction, requestSessionChangeAction } from '@/actions/session-support';
import { ChangeRequestForm } from '@/components/support/ChangeRequestForm';
import { IncidentForm } from '@/components/support/IncidentForm';
import { getSessionForReport } from '@/data/instructor-dashboard';
import { isUuid } from '@/lib/ids';
import { formatCairoDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'الجلسة | رائد' };

type Props = { params: Promise<{ id: string }> };

const card = 'space-y-3 rounded-2xl border border-raed-green/10 bg-white p-6';

export default async function InstructorSessionPage({ params }: Props) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const s = await getSessionForReport(id);
  if (!s) notFound();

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
          <Link
            href={`/instructor/sessions/${s.id}/report`}
            className="rounded-xl border border-raed-green/30 px-5 py-2.5 text-sm font-semibold hover:bg-raed-sand/50"
          >
            تقرير الجلسة
          </Link>
        </div>
      </header>

      <section aria-label="طلب تغيير الموعد" className={card}>
        <h2 className="font-bold">طلب تغيير الموعد</h2>
        <p className="text-sm text-raed-green/70">
          يصل الطلب للإدارة وتقرر بعد التحقق من تعارض مواعيدك. يلزم قبل الجلسة بـ24 ساعة على الأقل.
        </p>
        <ChangeRequestForm action={requestSessionChangeAction} sessionId={s.id} />
      </section>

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

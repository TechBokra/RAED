import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { submitSessionReportAction } from '@/actions/instructor';
import { SessionReportForm } from '@/components/forms/SessionReportForm';
import { getSessionForReport } from '@/data/instructor-dashboard';
import { formatCairoDateTime } from '@/lib/format';
import { isUuid } from '@/lib/ids';

export const metadata: Metadata = { title: 'تقرير الجلسة | رائد' };

type Props = { params: Promise<{ id: string }> };

export default async function ReportPage({ params }: Props) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const session = await getSessionForReport(id);
  if (!session) notFound();

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <p className="text-sm">
        <Link href="/instructor" className="font-semibold text-raed-orange-deep hover:underline">
          ← جلساتي
        </Link>
      </p>
      <header>
        <h1 className="text-2xl font-bold">
          تقرير جلسة {session.childFirstName} ·{' '}
          <span className="tabular-nums">{session.position}</span>
        </h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {session.title} · {formatCairoDateTime(session.scheduledAt)}
        </p>
      </header>
      {session.hasReport ? (
        <p role="status" className="rounded-xl bg-white px-4 py-3 text-sm">
          سبق إرسال تقرير لهذه الجلسة. إعادة الإرسال تحدّثه.
        </p>
      ) : null}
      <SessionReportForm action={submitSessionReportAction} sessionId={session.id} />
    </div>
  );
}

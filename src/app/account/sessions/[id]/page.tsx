import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import {
  cancelSessionChangeAction,
  reportIncidentAction,
  requestSessionChangeAction,
  submitFeedbackAction,
} from '@/actions/session-support';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { ChangeRequestForm } from '@/components/support/ChangeRequestForm';
import { FeedbackForm } from '@/components/support/FeedbackForm';
import { IncidentForm } from '@/components/support/IncidentForm';
import { cardClass } from '@/components/ui/styles';
import { getGuardianSession } from '@/data/guardian-sessions';
import { formatCairoDateTime } from '@/lib/format';
import { isUuid } from '@/lib/ids';
import { SESSION_STATUS_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'تفاصيل الجلسة | رائد' };

type Props = { params: Promise<{ id: string }> };

const card = `space-y-3 ${cardClass}`;

export default async function GuardianSessionPage({ params }: Props) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const s = await getGuardianSession(id);
  if (!s) notFound();

  const joinable = ['scheduled', 'confirmed', 'pending'].includes(s.status) && s.scheduledAt;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <p className="text-sm">
        <Link
          href="/account/sessions"
          className="font-semibold text-raed-orange-deep hover:underline"
        >
          ← كل الجلسات
        </Link>
      </p>

      <header>
        <h1 className="text-2xl font-bold">
          {s.childName} · الجلسة <span className="tabular-nums">{s.position}</span>
        </h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {s.title} · {s.scheduledAt ? formatCairoDateTime(s.scheduledAt) : ''} ·{' '}
          {SESSION_STATUS_LABELS[s.status] ?? s.status}
        </p>
        {joinable ? (
          <Link
            href={`/session/${s.id}`}
            className="mt-3 inline-block rounded-xl bg-raed-green px-5 py-2.5 text-sm font-bold text-white hover:bg-raed-green-light"
          >
            صفحة دخول الجلسة
          </Link>
        ) : null}
      </header>

      {s.adapted ? (
        <section aria-label="تكييف الجلسة" className={card}>
          <h2 className="font-bold">كُيِّفت هذه الجلسة لطفلك</h2>
          <p className="text-sm text-raed-green/70">
            اختار المدرب مع مشرف الجودة موضوعًا يناسب طفلك الآن أكثر ضمن المنهج نفسه.
            {s.adaptationReason ? ` السبب: ${s.adaptationReason}` : ''}
          </p>
        </section>
      ) : null}

      {s.canGiveFeedback ? (
        <section aria-label="تقييم الجلسة" className={card}>
          <h2 className="font-bold">كيف كانت الجلسة؟</h2>
          <FeedbackForm action={submitFeedbackAction} sessionId={s.id} />
        </section>
      ) : null}
      {s.feedbackDone ? (
        <p role="status" className="rounded-2xl bg-white px-6 py-4 text-sm">
          وصلنا تقييمك لهذه الجلسة. شكرًا لك.
        </p>
      ) : null}

      <section aria-label="تغيير الموعد" className={card}>
        <h2 className="font-bold">تغيير موعد الجلسة</h2>
        <p className="text-sm text-raed-green/70">
          يُسمح بتغيير الموعد مرتين في كل اشتراك، قبل الجلسة بـ24 ساعة على الأقل. استُهلك{' '}
          <span className="tabular-nums">{s.changesUsed}</span> من 2.
        </p>
        {s.pendingChange ? (
          <div className="space-y-2 rounded-xl bg-raed-sand/60 p-4 text-sm">
            <p className="font-semibold">طلبك بانتظار قرار الإدارة</p>
            <p>الموعد المقترح: {formatCairoDateTime(s.pendingChange.proposedAt)}</p>
            <p>السبب: {s.pendingChange.reason}</p>
            <AdminActionForm
              action={cancelSessionChangeAction}
              hidden={{ requestId: s.pendingChange.id, sessionId: s.id }}
              label="إلغاء الطلب"
              tone="neutral"
              confirmMessage="إلغاء طلب تغيير الموعد؟"
            />
          </div>
        ) : s.canRequestChange ? (
          <ChangeRequestForm action={requestSessionChangeAction} sessionId={s.id} />
        ) : (
          <p role="status" className="rounded-xl bg-raed-orange-light px-4 py-3 text-sm">
            {s.changeBlockedReason}
          </p>
        )}
      </section>

      {s.canReport ? (
        <section aria-label="إبلاغ عن مشكلة" className={card}>
          <h2 className="font-bold">الإبلاغ عن مشكلة</h2>
          <p className="text-sm text-raed-green/70">
            إن كان لديك أي قلق على سلامة طفلك أو راحته النفسية فبلّغنا فورًا؛ هذه البلاغات تصل
            للإدارة بصفة عاجلة.
          </p>
          <IncidentForm action={reportIncidentAction} sessionId={s.id} />
        </section>
      ) : null}
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';

import { sendCoachMessageAction } from '@/actions/messages';
import { CoachMessageForm } from '@/components/forms/CoachMessageForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getCoachBoard, getThreadSummaries } from '@/data/messages/messages';
import { getFeatureFlags } from '@/data/site/feature-flags';
import { formatCairoDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'الرسائل | رائد' };

export default async function InstructorMessagesPage() {
  const flags = await getFeatureFlags();
  const [board, threads] = await Promise.all([
    flags['messages.coach'] ? getCoachBoard() : Promise.resolve([]),
    flags['messages.parent_trainer'] ? getThreadSummaries('instructor') : Promise.resolve([]),
  ]);
  if (!board || !threads) return <LoadError what="الرسائل" />;

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/instructor"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← جلساتي
        </Link>
        <h1 className="mt-2 text-2xl font-bold">الرسائل</h1>
      </div>

      {flags['messages.coach'] ? (
        <section aria-label="رسالة الأسبوع لأطفالك" className="space-y-4">
          <div>
            <h2 className="text-lg font-bold">رسالة الأسبوع لأطفالك</h2>
            <p className="mt-1 text-sm text-raed-green/70">
              رسالة قصيرة وإيجابية يقرؤها الطفل في لوحته ولا يردّ عليها، ويراها ولي الأمر أيضًا.
              رسالة واحدة لكل طفل في الأسبوع، وتستطيع تعديلها خلاله.
            </p>
          </div>
          {board.length === 0 ? (
            <EmptyState align="start">لا أطفال فعّالون عندك الآن.</EmptyState>
          ) : (
            board.map((row) => (
              <div
                key={row.enrollmentId}
                className="rounded-2xl border border-raed-green/10 bg-white p-5"
              >
                <CoachMessageForm
                  action={sendCoachMessageAction}
                  enrollmentId={row.enrollmentId}
                  childFirstName={row.childFirstName}
                  current={row.current}
                />
              </div>
            ))
          )}
        </section>
      ) : null}

      {flags['messages.parent_trainer'] ? (
        <section aria-label="رسائل أولياء الأمور" className="space-y-4">
          <h2 className="text-lg font-bold">رسائل أولياء الأمور</h2>
          {threads.length === 0 ? (
            <EmptyState align="start">لا محادثات بعد.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {threads.map((t) => (
                <li key={t.enrollmentId}>
                  <Link
                    href={`/instructor/messages/${t.enrollmentId}`}
                    className="block rounded-2xl border border-raed-green/10 bg-white p-4 transition hover:border-raed-orange"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-bold">{t.childName}</p>
                      {t.unread > 0 ? (
                        <span className="rounded-full bg-raed-orange px-2 py-0.5 text-xs font-bold text-raed-green">
                          {t.unread} جديدة
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 line-clamp-1 text-sm text-raed-green/70">
                      {t.lastBody ?? 'لا رسائل بعد'}
                    </p>
                    {t.lastAt ? (
                      <p className="mt-1 text-xs text-raed-green/70">
                        {formatCairoDateTime(t.lastAt)}
                      </p>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {!flags['messages.coach'] && !flags['messages.parent_trainer'] ? (
        <EmptyState>الرسائل غير مفعّلة حاليًا. تُفعّلها الإدارة من الإعدادات.</EmptyState>
      ) : null}
    </div>
  );
}

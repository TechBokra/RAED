import { MessageCircleHeart } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { markCoachMessageReadAction } from '@/actions/messages';
import { MarkReadOnMount } from '@/components/forms/MarkReadOnMount';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getCoachMessages } from '@/data/messages/messages';
import { getFeatureFlags } from '@/data/site/feature-flags';
import { formatDayMonth } from '@/lib/format';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';

export const metadata: Metadata = { title: 'رسالتي من المدرب | رائد' };

export default async function StudentCoachMessagePage() {
  const flags = await getFeatureFlags();
  if (!flags['messages.coach']) {
    return <EmptyState>{FEATURE_CLOSED_MESSAGES['messages.coach']}</EmptyState>;
  }
  const messages = await getCoachMessages({ limit: 6 });
  if (!messages) return <LoadError what="رسالتك" />;

  const [latest, ...older] = messages;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/student"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← اليوم
        </Link>
        <h1 className="mt-2 text-2xl font-bold">رسالتي من المدرب</h1>
      </div>

      {latest ? (
        <article
          aria-label="رسالة هذا الأسبوع"
          className="rounded-3xl border border-raed-orange/30 bg-white p-6 sm:p-8"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-raed-orange/15 text-raed-orange-deep">
              <MessageCircleHeart className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="text-sm text-raed-green/70">أسبوع {formatDayMonth(latest.weekStart)}</p>
          </div>
          <p className="mt-4 whitespace-pre-wrap break-words text-lg leading-loose">
            {latest.body}
          </p>
          {!latest.read ? (
            <MarkReadOnMount action={markCoachMessageReadAction.bind(null, latest.id)} />
          ) : null}
        </article>
      ) : (
        <EmptyState>لم يكتب مدربك لك رسالة بعد. ستجدها هنا حين يكتبها.</EmptyState>
      )}

      {older.length > 0 ? (
        <section aria-label="رسائل سابقة" className="space-y-3">
          <h2 className="text-lg font-bold">رسائل سابقة</h2>
          <ul className="space-y-3">
            {older.map((m) => (
              <li key={m.id} className="rounded-2xl border border-raed-green/10 bg-white p-4">
                <p className="text-xs text-raed-green/70">أسبوع {formatDayMonth(m.weekStart)}</p>
                <p className="mt-1 whitespace-pre-wrap break-words">{m.body}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

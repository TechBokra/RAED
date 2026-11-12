import type { Metadata } from 'next';
import Link from 'next/link';

import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getThreadSummaries } from '@/data/messages/messages';
import { getFeatureFlags } from '@/data/site/feature-flags';
import { formatCairoDateTime } from '@/lib/format';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';

export const metadata: Metadata = { title: 'التواصل مع المدرب | رائد' };

export default async function GuardianMessagesPage() {
  if (!(await getFeatureFlags())['messages.parent_trainer']) {
    return <EmptyState>{FEATURE_CLOSED_MESSAGES['messages.parent_trainer']}</EmptyState>;
  }
  const threads = await getThreadSummaries('guardian');
  if (!threads) return <LoadError what="المحادثات" />;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/account"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← لوحتي
        </Link>
        <h1 className="mt-2 text-2xl font-bold">التواصل مع المدرب</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          أرسل رسالة أو اطلب لقاءً قصيرًا مع مدرب ابنك. التواصل داخل المنصة فقط، وتراجع الإدارة
          الرسائل عند الحاجة.
        </p>
      </div>
      {threads.length === 0 ? (
        <EmptyState>تتاح المراسلة حين يكون لابنك اشتراك فعّال ومدرب مسند.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {threads.map((t) => (
            <li key={t.enrollmentId}>
              <Link
                href={`/account/messages/${t.enrollmentId}`}
                className="block rounded-2xl border border-raed-green/10 bg-white p-4 transition hover:border-raed-orange"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="font-bold">
                    {t.childName} · {t.counterpart}
                  </p>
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
                  <p className="mt-1 text-xs text-raed-green/70">{formatCairoDateTime(t.lastAt)}</p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

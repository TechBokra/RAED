import type { Metadata } from 'next';
import Link from 'next/link';

import { requestDataAction } from '@/actions/privacy';
import { DataRequestForm } from '@/components/forms/DataRequestForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getPrivacyOverview } from '@/data/guardian-privacy';
import { CONSENT_KIND_LABELS, type ConsentKind } from '@/lib/legal/consent';
import { DATA_REQUEST_KIND_LABELS, DATA_REQUEST_STATUS_LABELS } from '@/lib/privacy/schemas';

export const metadata: Metadata = { title: 'الخصوصية وبياناتك | رائد' };

const dateFormat = new Intl.DateTimeFormat('ar-EG', {
  timeZone: 'Africa/Cairo',
  dateStyle: 'medium',
});

export default async function PrivacyPage() {
  const data = await getPrivacyOverview();
  if (!data) return <LoadError what="بيانات الخصوصية" />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">الخصوصية وبياناتك</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          لك حق معرفة ما نحتفظ به عنك وعن أبنائك، وطلب نسخة منه أو حذفه. تُراجَع الطلبات يدويًا من
          الإدارة، وقد نحتفظ بما يوجبه القانون (كالسجلات المالية). اقرأ{' '}
          <Link href="/privacy" className="font-semibold underline">
            سياسة الخصوصية
          </Link>
          .
        </p>
      </div>

      <section className={cardClass} aria-label="موافقاتك">
        <h2 className="mb-3 text-lg font-bold">موافقاتك المسجّلة</h2>
        {data.consents.length === 0 ? (
          <p className="text-sm text-raed-green/70">
            لا موافقات مسجّلة بعد. تُسجَّل عند أول اشتراك.
          </p>
        ) : (
          <ul className="divide-y divide-raed-green/10 text-sm">
            {data.consents.map((c) => (
              <li
                key={`${c.kind}-${c.version}`}
                className="flex flex-wrap justify-between gap-2 py-2"
              >
                <span className="font-semibold">
                  {CONSENT_KIND_LABELS[c.kind as ConsentKind] ?? c.kind}
                </span>
                <span className="text-raed-green/70">
                  النسخة <span dir="ltr">{c.version}</span> ·{' '}
                  {dateFormat.format(new Date(c.acceptedAt))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={cardClass} aria-label="طلب جديد">
        <h2 className="mb-3 text-lg font-bold">طلب بيانات</h2>
        <DataRequestForm action={requestDataAction} kids={data.children} />
      </section>

      <section aria-label="طلباتك" className="space-y-3">
        <h2 className="text-lg font-bold">طلباتك</h2>
        {data.requests.length === 0 ? (
          <EmptyState>لا طلبات سابقة.</EmptyState>
        ) : (
          data.requests.map((r) => (
            <article key={r.id} className={cardClass}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold">
                  {DATA_REQUEST_KIND_LABELS[r.kind]}
                  {r.childName ? ` — ${r.childName}` : ''}
                </p>
                <span className="rounded-full bg-raed-sand px-2.5 py-0.5 text-xs font-bold">
                  {DATA_REQUEST_STATUS_LABELS[r.status]}
                </span>
              </div>
              <p className="mt-1 text-xs text-raed-green/60">
                {dateFormat.format(new Date(r.createdAt))}
              </p>
              {r.note ? <p className="mt-2 text-sm">ملاحظتك: {r.note}</p> : null}
              {r.reviewNote ? (
                <p className="mt-2 text-sm text-raed-green/80">رد الإدارة: {r.reviewNote}</p>
              ) : null}
            </article>
          ))
        )}
      </section>

      <p className="text-sm">
        <Link href="/account" className="font-bold text-raed-orange hover:underline">
          رجوع للوحة
        </Link>
      </p>
    </div>
  );
}

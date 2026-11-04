import { GraduationCap } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { expressInterestAction } from '@/actions/offerings';
import { OfferingInterestForm } from '@/components/forms/OfferingInterestForm';
import { PageHero } from '@/components/marketing/PageHero';
import { MarketingShell } from '@/components/MarketingShell';
import { LoadError } from '@/components/ui/PageStates';
import { getOfferingViewer, getPublishedOfferings, type OfferingViewer } from '@/data/offerings';
import { getSiteSections } from '@/data/site-sections';
import { DOMAIN_LABELS } from '@/lib/labels';
import { ageRangeLabel, OFFERING_KIND_LABELS } from '@/lib/offerings/schemas';
import type { OfferingCardData } from '@/lib/offerings/types';

export const metadata: Metadata = {
  title: 'الورش والخدمات الاستشارية | رائد',
  description:
    'ورش تدريبية قصيرة لكل محور من محاور رائد الخمسة، وخدمات استشارية للأسر والمدارس. سجّل اهتمامك وسنتواصل معك.',
};

// القائمة المنشورة تتغير من لوحة الإدارة، فلا تُخزَّن الصفحة.
export const dynamic = 'force-dynamic';

function groupByDomain(items: OfferingCardData[]) {
  const groups = new Map<string, OfferingCardData[]>();
  for (const o of items) {
    const key = o.domain ?? '_other';
    groups.set(key, [...(groups.get(key) ?? []), o]);
  }
  return [...groups.entries()];
}

function OfferingCard({ o, viewer }: { o: OfferingCardData; viewer: OfferingViewer }) {
  const age = ageRangeLabel(o.ageMin, o.ageMax);
  return (
    <article className="rounded-2xl border border-raed-green/10 bg-white p-6">
      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="rounded-full bg-raed-orange/15 px-2.5 py-0.5 text-raed-orange">
          {OFFERING_KIND_LABELS[o.kind]}
        </span>
        {age ? <span className="rounded-full bg-raed-sand px-2.5 py-0.5">{age}</span> : null}
        {o.category ? (
          <span className="rounded-full bg-raed-sand px-2.5 py-0.5">{o.category}</span>
        ) : null}
        {o.durationNote ? <span className="text-raed-green/60">{o.durationNote}</span> : null}
      </div>
      <h3 className="mt-3 text-lg font-extrabold">{o.title}</h3>
      {(o.goal ?? o.description) ? (
        <p className="mt-2 text-sm leading-relaxed text-raed-green/80">{o.goal ?? o.description}</p>
      ) : null}

      {o.topics.length > 0 || o.activities.length > 0 || o.audience || o.notes ? (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-bold text-raed-orange">التفاصيل</summary>
          <div className="mt-3 space-y-3 text-raed-green/85">
            {o.audience ? (
              <p>
                <span className="font-bold">الفئة المستهدفة: </span>
                {o.audience}
              </p>
            ) : null}
            {o.topics.length > 0 ? (
              <div>
                <p className="font-bold">المحاور</p>
                <ul className="mt-1 list-disc space-y-0.5 ps-5">
                  {o.topics.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {o.activities.length > 0 ? (
              <div>
                <p className="font-bold">الأنشطة</p>
                <ul className="mt-1 list-disc space-y-0.5 ps-5">
                  {o.activities.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {o.notes ? <p>{o.notes}</p> : null}
          </div>
        </details>
      ) : null}

      <div className="mt-4 border-t border-raed-green/10 pt-4">
        {viewer.kind === 'guardian' ? (
          <OfferingInterestForm
            action={expressInterestAction}
            offeringId={o.id}
            kids={viewer.children}
          />
        ) : viewer.kind === 'anonymous' ? (
          <p className="text-sm">
            <Link
              href={`/login?next=${encodeURIComponent('/workshops')}`}
              className="font-bold text-raed-orange hover:underline"
            >
              سجّل الدخول
            </Link>{' '}
            كولي أمر لتسجيل اهتمامك، أو{' '}
            <Link href="/signup" className="font-bold text-raed-orange hover:underline">
              أنشئ حسابًا
            </Link>
            .
          </p>
        ) : (
          <p className="text-sm text-raed-green/70">تسجيل الاهتمام متاح لأولياء الأمور.</p>
        )}
      </div>
    </article>
  );
}

export default async function WorkshopsPage() {
  if (!(await getSiteSections())['page.workshops']) notFound();
  const [offerings, viewer] = await Promise.all([getPublishedOfferings(), getOfferingViewer()]);

  return (
    <MarketingShell adPage="workshops">
      <PageHero
        slot="heroWorkshops"
        icon={<GraduationCap aria-hidden="true" />}
        eyebrow="الورش والاستشارات"
        title="ورش قصيرة تُفتح عند وجود طلب"
        lead="إلى جانب الجلسات الفردية الأسبوعية، نقدّم ورشًا تدريبية في المحاور الخمسة وخدمات استشارية للأسر والمدارس. سجّل اهتمامك، وحين يكتمل العدد نتواصل معك بالموعد والتفاصيل."
      />
      <section className="py-14 sm:py-20">
        <div className="mx-auto max-w-5xl space-y-12 px-4 sm:px-6 lg:px-8">
          {offerings === null ? (
            <LoadError what="الورش" />
          ) : offerings.length === 0 ? (
            <div className="rounded-3xl border border-raed-green/15 bg-white p-8 text-center sm:p-12">
              <h2 className="text-xl font-extrabold sm:text-2xl">الورش تُعلن قريبًا</h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-raed-green/75">
                نجهّز أولى الورش. يمكنك في الأثناء البدء بالجلسات الفردية الأسبوعية.
              </p>
              <Link
                href="/pricing"
                className="mt-6 inline-block rounded-xl bg-raed-orange px-6 py-3 text-sm font-bold text-white transition hover:bg-raed-orange-hover"
              >
                عرض الباقات
              </Link>
            </div>
          ) : (
            groupByDomain(offerings).map(([key, items]) => (
              <div key={key} className="space-y-4">
                <h2 className="text-xl font-extrabold sm:text-2xl">
                  {key === '_other'
                    ? 'خدمات استشارية وإرشادية'
                    : `المحور ${DOMAIN_LABELS[key] ?? key}`}
                </h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {items.map((o) => (
                    <OfferingCard key={o.id} o={o} viewer={viewer} />
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </MarketingShell>
  );
}

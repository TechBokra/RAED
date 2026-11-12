import Link from 'next/link';

import { MarketingShell } from '@/components/site/MarketingShell';
import { CollapsibleNav } from '@/components/ui/CollapsibleNav';
import { formatNumber } from '@/lib/format';
import { buildWhatsAppLink } from '@/lib/integrations/whatsapp';
import { LEGAL_DOCS, LEGAL_ORDER } from '@/lib/legal';
import { DRAFT_NOTICE, PLATFORM_NAME, REVIEW_STATUS, UPDATED_AT, VERSION } from '@/lib/legal/meta';
import { renderLegalDoc } from '@/lib/legal/render';
import type { LegalBlock, LegalSlug } from '@/lib/legal/types';
import {
  DEFAULT_POLICY,
  formatInternational,
  type PlatformSettings,
} from '@/lib/settings/platform';
import { applyLegalTexts, type Overrides } from '@/lib/site-texts/resolve';
import { getSupportEmail } from '@/lib/support';

function Block({ block }: { block: LegalBlock }) {
  if (typeof block === 'string') {
    return <p className="leading-8 text-raed-green/85">{block}</p>;
  }
  return (
    <ul className="list-disc space-y-2 ps-5 leading-8 text-raed-green/85 marker:text-raed-orange">
      {block.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

const dateFormat = new Intl.DateTimeFormat('ar-EG', {
  timeZone: 'Africa/Cairo',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

/** عرض موحّد للمستندات القانونية: فهرس، وسم المسودة، قناة التواصل، وروابط بقية السياسات. */
export function LegalDocument({
  slug,
  settings,
  overrides,
}: {
  slug: LegalSlug;
  /** إعدادات المنصة (تملأ أرقام السياسات ورقم واتساب). الافتراضي المثالي عند غيابها. */
  settings?: PlatformSettings;
  /** نصوص الصفحات المعدَّلة المنشورة (تُطبَّق قبل ملء رموز السياسات). */
  overrides?: Overrides;
}) {
  const policy = settings ?? { whatsapp: null, ...DEFAULT_POLICY };
  const doc = renderLegalDoc(
    overrides ? applyLegalTexts(LEGAL_DOCS[slug], overrides) : LEGAL_DOCS[slug],
    policy,
  );
  const supportEmail = getSupportEmail();
  const others = LEGAL_ORDER.filter((s) => s !== slug);

  return (
    <MarketingShell>
      <header className="border-b border-raed-green/10 bg-white/60 py-10 sm:py-14">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold text-raed-orange-deep">{PLATFORM_NAME}</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{doc.title}</h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-raed-green/75">{doc.summary}</p>
          <p className="mt-4 text-xs text-raed-green/70">
            النسخة {VERSION} · آخر تحديث{' '}
            <time dateTime={UPDATED_AT}>{dateFormat.format(new Date(UPDATED_AT))}</time>
          </p>
          {REVIEW_STATUS === 'draft' ? (
            <p
              role="note"
              className="mt-5 rounded-xl border border-raed-orange/40 bg-raed-orange/10 px-4 py-3 text-sm leading-relaxed"
            >
              <strong>مسودة قيد المراجعة القانونية.</strong> {DRAFT_NOTICE}
            </p>
          ) : null}
        </div>
      </header>

      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[15rem_1fr] lg:gap-12 lg:px-8 lg:py-14">
        <nav aria-label="محتويات الصفحة" className="lg:sticky lg:top-24 lg:self-start">
          <CollapsibleNav label="محتويات الصفحة" from="lg">
            <ol className="space-y-1 text-sm">
              {doc.sections.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="block py-2 text-raed-green/75 hover:text-raed-orange"
                  >
                    {s.heading}
                  </a>
                </li>
              ))}
            </ol>
          </CollapsibleNav>
        </nav>

        <article className="min-w-0 space-y-10">
          {doc.sections.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-extrabold sm:text-2xl">
                <span className="me-2 text-raed-orange-deep tabular-nums">
                  {formatNumber(i + 1)}.
                </span>
                {s.heading}
              </h2>
              {s.body.map((b, j) => (
                <Block key={j} block={b} />
              ))}
            </section>
          ))}

          <section
            id="contact"
            className="scroll-mt-24 rounded-2xl border border-raed-green/10 bg-white p-6"
          >
            <h2 className="text-lg font-extrabold">التواصل بشأن هذه السياسة</h2>
            {policy.whatsapp || supportEmail ? (
              <ul className="mt-2 space-y-1 leading-8">
                {policy.whatsapp ? (
                  <li>
                    واتساب:{' '}
                    <a
                      href={buildWhatsAppLink(
                        policy.whatsapp,
                        'السلام عليكم، لدي استفسار بخصوص منصة رائد',
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="inline-block py-1 font-bold text-raed-orange-deep hover:underline"
                    >
                      {formatInternational(policy.whatsapp)}
                    </a>
                  </li>
                ) : null}
                {supportEmail ? (
                  <li>
                    البريد:{' '}
                    <a
                      href={`mailto:${supportEmail}`}
                      className="break-all font-bold text-raed-orange-deep hover:underline"
                    >
                      {supportEmail}
                    </a>
                  </li>
                ) : null}
              </ul>
            ) : (
              <p className="mt-2 leading-8 text-raed-green/80">
                ستُعلن قناة التواصل الرسمية في هذه الصفحة قبل فتح الاشتراك.
              </p>
            )}
          </section>

          <nav aria-label="سياسات أخرى" className="border-t border-raed-green/10 pt-6">
            <p className="text-sm font-bold">سياسات أخرى</p>
            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {others.map((s) => (
                <li key={s}>
                  <Link
                    href={`/${s}`}
                    className="inline-block py-1.5 font-semibold text-raed-orange-deep hover:underline"
                  >
                    {LEGAL_DOCS[s].title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </article>
      </div>
    </MarketingShell>
  );
}

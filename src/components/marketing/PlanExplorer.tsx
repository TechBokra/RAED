'use client';

import { CheckCircle2, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';

import type { PublicPlan } from '@/data/public-plans';
import { type AgeBand, ageBandLabel } from '@/lib/age';
import { formatEgp } from '@/lib/format';
import {
  bandNote,
  describePlan,
  formatMonths,
  monthlyPrice,
  type OutlineSession,
  planCoverage,
  savingPercent,
  SESSION_MINUTES,
  tierSlotIndex,
} from '@/lib/plan-detail';
import { bestValueIndex, pricePerSession } from '@/lib/pricing';

type Props = {
  plans: PublicPlan[];
  /** المنهج المعتمد لكل برنامج (مفتاحه معرّف البرنامج). فارغ = لا تفصيل منهجي. */
  outlines: Record<string, OutlineSession[]>;
  /** صور الباقة الأقصر/المتوسطة/الأطول، تُرسم على الخادم من مساحات «صور الموقع». */
  images: readonly [ReactNode, ReactNode, ReactNode];
};

const arabic = new Intl.NumberFormat('ar-EG');
const num = (n: number) => arabic.format(n);

/** يجمع الباقات حسب الفئة العمرية بترتيبها الطبيعي، وفي كل فئة بترتيب عدد الجلسات. */
function groupByBand(plans: PublicPlan[]): { band: AgeBand | null; plans: PublicPlan[] }[] {
  const map = new Map<AgeBand | null, PublicPlan[]>();
  for (const p of plans) map.set(p.ageBand, [...(map.get(p.ageBand) ?? []), p]);
  return [...map.entries()]
    .map(([band, list]) => ({
      band,
      plans: [...list].sort((a, b) => a.sessionsCount - b.sessionsCount),
    }))
    .sort((a, b) => (a.band ?? '').localeCompare(b.band ?? '', 'en', { numeric: true }));
}

/** باقات الاشتراك: تبويب للفئة العمرية، ثم بطاقة لكل باقة بصورة ووصف مبني على المنهج الفعلي. */
export function PlanExplorer({ plans, outlines, images }: Props) {
  const groups = groupByBand(plans);
  const [active, setActive] = useState(0);
  const group = groups[active] ?? groups[0];
  if (!group) return null;

  const outline = outlines[group.plans[0]?.programId ?? ''] ?? [];
  const best = bestValueIndex(group.plans);
  const note = bandNote(group.plans, outline);

  return (
    <div className="space-y-8">
      {groups.length > 1 ? (
        <div className="space-y-3 text-center">
          <p className="text-sm font-semibold text-raed-green/80">اختر الفئة العمرية لطفلك</p>
          <div
            role="group"
            aria-label="الفئة العمرية"
            className="flex flex-wrap justify-center gap-2"
          >
            {groups.map((g, i) => (
              <button
                key={g.band ?? 'none'}
                type="button"
                aria-pressed={i === active}
                onClick={() => setActive(i)}
                className={`rounded-full border px-5 py-2.5 text-sm font-bold transition ${
                  i === active
                    ? 'border-raed-green bg-raed-green text-white'
                    : 'border-raed-green/20 bg-white hover:border-raed-orange'
                }`}
              >
                {ageBandLabel(g.band)}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {note ? (
        <p className="mx-auto max-w-3xl rounded-2xl bg-raed-sand/50 px-5 py-3 text-center text-sm leading-relaxed text-raed-green/85">
          {note}
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        {group.plans.map((plan, i) => {
          const coverage = planCoverage(outline, plan.sessionsCount);
          const saving = savingPercent(plan, group.plans);
          const titles = outline.filter((s) => s.position <= plan.sessionsCount);
          const image = images[tierSlotIndex(i, group.plans.length)];

          return (
            <article
              key={plan.id}
              className={`relative flex flex-col overflow-hidden rounded-3xl border bg-white shadow-xs ${
                best === i
                  ? 'border-raed-orange ring-2 ring-raed-orange/30'
                  : 'border-raed-green/15'
              }`}
            >
              <div className="relative">
                {image}
                {best === i ? (
                  <span className="absolute top-3 right-3 rounded-full bg-raed-orange px-3 py-1 text-xs font-bold text-white shadow-sm">
                    الأقل تكلفة للجلسة
                  </span>
                ) : null}
              </div>

              <div className="flex flex-1 flex-col p-6">
                <p className="text-xs font-bold text-raed-orange-deep">
                  {coverage?.coversAll
                    ? 'المنهج كاملًا'
                    : coverage
                      ? `الجلسات ١ إلى ${num(plan.sessionsCount)} من ${num(coverage.total)}`
                      : `${num(plan.sessionsCount)} جلسة`}
                </p>
                <h3 className="mt-1 text-xl font-extrabold">{plan.name}</h3>
                <p className="mt-3 text-sm leading-relaxed text-raed-green/80">
                  {describePlan(plan, coverage)}
                </p>

                {coverage ? (
                  <ul aria-label="المجالات" className="mt-4 flex flex-wrap gap-2">
                    {coverage.domains.map((d) => (
                      <li
                        key={d.domain}
                        className="rounded-full bg-raed-sand/60 px-3 py-1 text-xs font-semibold"
                      >
                        {d.label} <b className="text-raed-orange-deep">{num(d.count)}</b>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <div className="mt-5 border-t border-raed-green/10 pt-5">
                  <p className="text-3xl font-extrabold text-raed-orange">
                    {formatEgp(plan.priceTotal)}
                  </p>
                  <p className="mt-1 text-sm text-raed-green/75">
                    بمعدل {formatEgp(pricePerSession(plan))} للجلسة · نحو{' '}
                    {formatEgp(monthlyPrice(plan))} شهريًا
                  </p>
                  {saving !== null ? (
                    <p className="mt-2 inline-block rounded-full bg-raed-green/10 px-3 py-1 text-xs font-bold text-raed-green">
                      توفير {num(saving)}٪ في سعر الجلسة مقارنة بأقصر باقة
                    </p>
                  ) : null}
                </div>

                <ul className="mt-5 space-y-2 text-sm">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 aria-hidden className="h-4 w-4 shrink-0 text-raed-orange" />
                    جلسة فيديو فردية {num(SESSION_MINUTES)} دقيقة أسبوعيًا
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 aria-hidden className="h-4 w-4 shrink-0 text-raed-orange" />
                    مدرب معتمد مخصص لطفلك لمدة {formatMonths(plan.durationMonths)}
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 aria-hidden className="h-4 w-4 shrink-0 text-raed-orange" />
                    تحدٍّ يومي بنقاط وشارات وتقرير لولي الأمر
                  </li>
                </ul>

                {titles.length > 0 ? (
                  <details className="group mt-5 rounded-xl border border-raed-green/10">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-bold">
                      <span>عناوين الجلسات ({num(titles.length)})</span>
                      <ChevronDown
                        aria-hidden
                        className="h-4 w-4 transition group-open:rotate-180"
                      />
                    </summary>
                    <ol className="max-h-64 list-decimal space-y-1.5 overflow-y-auto border-t border-raed-green/10 px-4 py-3 ps-9 text-xs leading-relaxed text-raed-green/85 marker:font-bold marker:text-raed-orange-deep">
                      {titles.map((s) => (
                        <li key={s.position}>{s.title}</li>
                      ))}
                    </ol>
                  </details>
                ) : null}

                <div className="mt-auto pt-6">
                  <Link
                    href="/signup"
                    className="block rounded-xl bg-raed-orange px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-raed-orange-hover"
                  >
                    ابدأ الاشتراك
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

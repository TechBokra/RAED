'use client';

import { Clock, Search, Users } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { OfferingInterestSlot } from '@/components/forms/OfferingInterestSlot';
import { WorkshopSessionsSlot } from '@/components/marketing/WorkshopSessionsSlot';
import { AUDIENCE_LABELS, type AudienceGroup, audienceGroupOfRange } from '@/lib/age';
import {
  availableGroups,
  type CatalogFilter,
  facetCounts,
  filterOfferings,
  groupOfferings,
  groupTitle,
  isFiltered,
  NO_FILTER,
} from '@/lib/offerings/catalog';
import { OFFERING_KIND_LABELS } from '@/lib/offerings/kind-labels';
import type { OfferingCardData } from '@/lib/offerings/types';

type Props = {
  offerings: OfferingCardData[];
  /** صورة رأس كل مجموعة (مفتاحها المحور أو _other)، تُرسم على الخادم من مساحات «صور الموقع». */
  headerImages: Record<string, ReactNode>;
};

const AUDIENCES: AudienceGroup[] = ['under15', 'from15'];
const KINDS = ['workshop', 'consultation'] as const;

const arabic = new Intl.NumberFormat('ar-EG');
const num = (n: number) => arabic.format(n);

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full border px-4 py-1.5 text-sm font-bold transition ${
        active
          ? 'border-raed-green bg-raed-green text-white'
          : 'border-raed-green/20 bg-white hover:border-raed-orange'
      }`}
    >
      {children}
    </button>
  );
}

/** لا فئات عمرية في الواجهة العامة: «أقل من 15» أو «15 فأكثر» أو «للجميع»؛ والاستشارات (بلا عمر) بلا وسم. */
function audienceLabelOf(o: Pick<OfferingCardData, 'ageMin' | 'ageMax'>): string | null {
  const g = audienceGroupOfRange(o.ageMin, o.ageMax);
  if (g) return AUDIENCE_LABELS[g];
  return o.ageMin === null || o.ageMax === null ? null : 'للجميع';
}

function OfferingCard({ o }: { o: OfferingCardData }) {
  const [interestOpen, setInterestOpen] = useState(false);
  const audience = audienceLabelOf(o);
  const summary = o.goal ?? o.description;
  const hasDetails = o.topics.length > 0 || o.activities.length > 0 || o.audience || o.notes;

  return (
    <article className="flex flex-col rounded-2xl border border-raed-green/10 bg-white p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="rounded-full bg-raed-orange/15 px-2.5 py-0.5 text-raed-orange-deep">
          {OFFERING_KIND_LABELS[o.kind]}
        </span>
        {audience ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-raed-sand px-2.5 py-0.5">
            <Users className="h-3 w-3" aria-hidden="true" />
            {audience}
          </span>
        ) : null}
        {o.durationNote ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-raed-sand px-2.5 py-0.5">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {o.durationNote}
          </span>
        ) : null}
        {o.category ? (
          <span className="rounded-full bg-raed-sand px-2.5 py-0.5">{o.category}</span>
        ) : null}
      </div>
      <h3 className="mt-3 text-base font-extrabold leading-snug">{o.title}</h3>
      {summary ? (
        <p className="mt-2 text-sm leading-relaxed text-raed-green/80">{summary}</p>
      ) : null}

      {hasDetails ? (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-bold text-raed-orange-deep">التفاصيل</summary>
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

      {o.kind === 'workshop' ? (
        <WorkshopSessionsSlot offeringId={o.id} childRequired={o.ageMin !== null} />
      ) : null}

      <div className="mt-auto pt-4">
        {interestOpen ? (
          <div className="space-y-3 border-t border-raed-green/10 pt-4">
            <OfferingInterestSlot offeringId={o.id} />
            <button
              type="button"
              onClick={() => setInterestOpen(false)}
              className="text-sm font-bold text-raed-green/70 hover:underline"
            >
              إغلاق
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setInterestOpen(true)}
            className="w-full rounded-xl border border-raed-orange px-4 py-2 text-sm font-bold text-raed-orange-deep transition hover:bg-raed-orange hover:text-white"
          >
            سجّل اهتمامك
          </button>
        )}
      </div>
    </article>
  );
}

/** عدد البطاقات المعروضة لكل مجموعة قبل «عرض الكل»، ما دامت لا تصفية. */
const PREVIEW = 4;

/** كتالوج الورش والاستشارات: نوع وبحث وعمر ومحاور مصوَّرة، ثم مجموعات تُعرض مختصرة وتُفتح بطلب. */
export function WorkshopCatalog({ offerings, headerImages }: Props) {
  const [filter, setFilter] = useState<CatalogFilter>(NO_FILTER);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const set = (patch: Partial<CatalogFilter>) => setFilter((f) => ({ ...f, ...patch }));

  const shown = filterOfferings(offerings, filter);
  const groups = groupOfferings(shown);
  const filtered = isFiltered(filter);
  const counts = facetCounts(offerings, filter);
  const kindTotal = Object.values(counts.kind).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-8">
      <div className="space-y-5 rounded-2xl border border-raed-green/10 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div
            role="group"
            aria-label="النوع"
            className="grid flex-1 grid-cols-3 gap-1 rounded-xl bg-raed-sand p-1"
          >
            {[
              { key: null, label: 'الكل', n: kindTotal },
              ...KINDS.map((k) => ({
                key: k,
                label: k === 'workshop' ? 'ورش' : 'خدمات استشارية',
                n: counts.kind[k] ?? 0,
              })),
            ].map((t) => (
              <button
                key={t.key ?? 'all'}
                type="button"
                aria-pressed={filter.kind === t.key}
                onClick={() => set({ kind: t.key })}
                className={`rounded-lg px-3 py-2 text-sm font-bold transition ${
                  filter.kind === t.key ? 'bg-raed-green text-white shadow-xs' : 'hover:bg-white'
                }`}
              >
                {t.label} <span className="font-semibold opacity-70">{num(t.n)}</span>
              </button>
            ))}
          </div>
          <label className="relative sm:w-64">
            <span className="sr-only">ابحث بعنوان الورشة</span>
            <Search
              className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-raed-green/70"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filter.query}
              onChange={(e) => set({ query: e.target.value })}
              placeholder="ابحث بعنوان الورشة"
              className="w-full rounded-xl border border-raed-green/20 bg-white py-2 ps-9 pe-3 text-sm outline-none focus:border-raed-orange"
            />
          </label>
        </div>

        <div role="group" aria-label="عمر طفلك" className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-raed-green/70">عمر طفلك</span>
          {([null, ...AUDIENCES] as const).map((a) => (
            <Chip
              key={a ?? 'all'}
              active={filter.audience === a}
              onClick={() => set({ audience: a })}
            >
              {a === null ? 'الكل' : AUDIENCE_LABELS[a]}
            </Chip>
          ))}
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold text-raed-green/70">المحور</p>
          <div role="group" aria-label="المحور" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {availableGroups(offerings).map((g) => {
              const active = filter.group === g;
              const n = counts.group[g] ?? 0;
              return (
                <button
                  key={g}
                  type="button"
                  aria-pressed={active}
                  disabled={n === 0 && !active}
                  onClick={() => set({ group: active ? null : g })}
                  className={`overflow-hidden rounded-xl border text-center transition disabled:opacity-40 ${
                    active
                      ? 'border-raed-orange ring-2 ring-raed-orange'
                      : 'border-raed-green/15 hover:border-raed-orange'
                  }`}
                >
                  {headerImages[g]}
                  <span className="block px-1 py-1.5 text-xs font-bold leading-tight">
                    {groupTitle(g)
                      .replace('المحور ', '')
                      .replace('ورش عامة وخدمات استشارية', 'عامة')}{' '}
                    <span className="font-semibold opacity-60">{num(n)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="flex flex-wrap items-center gap-3 text-sm text-raed-green/70" role="status">
          <span>
            يعرض {num(shown.length)} من {num(offerings.length)}
          </span>
          {filtered ? (
            <button
              type="button"
              onClick={() => setFilter(NO_FILTER)}
              className="font-bold text-raed-orange-deep hover:underline"
            >
              إزالة التصفية
            </button>
          ) : null}
        </p>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-raed-green/15 bg-white p-8 text-center">
          <p className="font-bold">لا توجد نتائج بهذه التصفية.</p>
          <button
            type="button"
            onClick={() => setFilter(NO_FILTER)}
            className="mt-3 text-sm font-bold text-raed-orange-deep hover:underline"
          >
            عرض كل الورش والخدمات
          </button>
        </div>
      ) : (
        groups.map((g) => {
          const open = filtered || expanded.has(g.key);
          const visible = open ? g.items : g.items.slice(0, PREVIEW);
          return (
            <section key={g.key} aria-labelledby={`grp-${g.key}`} className="space-y-4">
              <h2 id={`grp-${g.key}`} className="text-xl font-extrabold sm:text-2xl">
                {g.title}{' '}
                <span className="text-sm font-semibold text-raed-green/70">
                  {num(g.items.length)}
                </span>
              </h2>
              <div className="grid items-stretch gap-4 md:grid-cols-2">
                {visible.map((o) => (
                  <OfferingCard key={o.id} o={o} />
                ))}
              </div>
              {visible.length < g.items.length ? (
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => new Set(prev).add(g.key))}
                  className="w-full rounded-xl border border-raed-green/20 bg-white py-2.5 text-sm font-bold transition hover:border-raed-orange"
                >
                  عرض كل {num(g.items.length)} في {g.title}
                </button>
              ) : null}
            </section>
          );
        })
      )}
    </div>
  );
}

'use client';

import { Clock, Search, Users } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useState, useSyncExternalStore } from 'react';

import { OfferingInterestSlot } from '@/components/forms/OfferingInterestSlot';
import { WorkshopSessionsSlot } from '@/components/marketing/WorkshopSessionsSlot';
import { AUDIENCE_LABELS, type AudienceGroup, audienceGroupOfRange } from '@/lib/age';
import { formatNumber } from '@/lib/format';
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
  /** نصوص التبويبات (مُدارة من «نصوص الموقع»). */
  tabTexts: TabTexts;
};

type Kind = OfferingCardData['kind'];
type TabTexts = Record<Kind, { label: string; lead: string }>;

const AUDIENCES: AudienceGroup[] = ['under15', 'from15'];
const KINDS: readonly Kind[] = ['workshop', 'consultation'];

/** مرساة الرابط لكل تبويب، فيُشارَك رابط الخدمات الاستشارية مباشرة. */
const TAB_HASH: Record<Kind, string> = { workshop: 'workshops', consultation: 'consultations' };
const subscribeHash = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const currentHash = () => window.location.hash;
const writeHash = (k: Kind) => {
  window.location.hash = TAB_HASH[k];
};
const kindOfHash = (hash: string): Kind | null =>
  KINDS.find((k) => `#${TAB_HASH[k]}` === hash) ?? null;

const num = formatNumber;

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

/** كتالوج الورش والاستشارات: تبويبان (ورش / خدمات استشارية)، وفي كل تبويب بحث ومحاور مصوَّرة، ثم مجموعات تُعرض مختصرة وتُفتح بطلب. */
export function WorkshopCatalog({ offerings, headerImages, tabTexts }: Props) {
  const present = KINDS.filter((k) => offerings.some((o) => o.kind === k));
  // التبويب يُقرأ من مرساة الرابط (#consultations): للخادم الفارغ، وبعد التحميل الحقيقي، فيعمل زر الرجوع أيضًا.
  const hash = useSyncExternalStore(subscribeHash, currentHash, () => '');
  const fromHash = kindOfHash(hash);
  const tab: Kind = fromHash && present.includes(fromHash) ? fromHash : (present[0] ?? 'workshop');
  // لكل تبويب تصفيته: محاور الورش لا تعني شيئًا في الاستشارات.
  const [filters, setFilters] = useState<Record<Kind, CatalogFilter>>({
    workshop: NO_FILTER,
    consultation: NO_FILTER,
  });
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const filter = filters[tab];
  const setFilter = (f: CatalogFilter) => setFilters((all) => ({ ...all, [tab]: f }));
  const set = (patch: Partial<CatalogFilter>) => setFilter({ ...filter, ...patch });

  const selectTab = (k: Kind) => {
    writeHash(k);
  };
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || present.length < 2) return;
    e.preventDefault();
    const next = present.find((k) => k !== tab) ?? tab;
    selectTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  const inTab = offerings.filter((o) => o.kind === tab);
  const effective: CatalogFilter = { ...filter, kind: tab };
  const shown = filterOfferings(offerings, effective);
  const groups = groupOfferings(shown, tab);
  const filtered = isFiltered(filter);
  const counts = facetCounts(offerings, effective);
  const tabGroups = availableGroups(inTab);
  const consult = tab === 'consultation';
  const noun = consult ? 'الخدمات الاستشارية' : 'الورش';

  return (
    <div className="space-y-8">
      {present.length > 1 ? (
        <div
          role="tablist"
          aria-label="الورش والخدمات الاستشارية"
          className="grid grid-cols-2 gap-1 rounded-2xl bg-raed-sand p-1"
        >
          {present.map((k) => (
            <button
              key={k}
              id={`tab-${k}`}
              type="button"
              role="tab"
              aria-selected={tab === k}
              aria-controls="catalog-panel"
              tabIndex={tab === k ? 0 : -1}
              onClick={() => selectTab(k)}
              onKeyDown={onTabKey}
              className={`rounded-xl px-3 py-3 text-base font-extrabold transition ${
                tab === k ? 'bg-raed-green text-white shadow-xs' : 'hover:bg-white'
              }`}
            >
              {tabTexts[k].label}{' '}
              <span className="text-sm font-semibold opacity-70">
                {num(offerings.filter((o) => o.kind === k).length)}
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <div
        id="catalog-panel"
        role={present.length > 1 ? 'tabpanel' : undefined}
        aria-labelledby={present.length > 1 ? `tab-${tab}` : undefined}
        className="space-y-8"
      >
        <p className="max-w-3xl text-sm leading-relaxed text-raed-green/80 sm:text-base">
          {tabTexts[tab].lead}
        </p>

        <div className="space-y-5 rounded-2xl border border-raed-green/10 bg-white p-4 sm:p-5">
          <label className="relative block sm:max-w-sm">
            <span className="sr-only">
              {consult ? 'ابحث في الخدمات الاستشارية' : 'ابحث بعنوان الورشة'}
            </span>
            <Search
              className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-raed-green/70"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filter.query}
              onChange={(e) => set({ query: e.target.value })}
              placeholder={consult ? 'ابحث في الخدمات الاستشارية' : 'ابحث بعنوان الورشة'}
              className="w-full rounded-xl border border-raed-green/20 bg-white py-2 ps-9 pe-3 text-sm outline-none focus:border-raed-orange"
            />
          </label>

          {consult ? null : (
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
          )}

          {tabGroups.length > 1 ? (
            <div>
              <p className="mb-2 text-sm font-semibold text-raed-green/70">المحور</p>
              <div
                role="group"
                aria-label="المحور"
                className="grid grid-cols-3 gap-2 sm:grid-cols-6"
              >
                {tabGroups.map((g) => {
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
                        {groupTitle(g, tab).replace('المحور ', '').replace('ورش عامة', 'عامة')}{' '}
                        <span className="font-semibold opacity-60">{num(n)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <p className="flex flex-wrap items-center gap-3 text-sm text-raed-green/70" role="status">
            <span>
              يعرض {num(shown.length)} من {num(inTab.length)}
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
            <p className="font-bold">
              {inTab.length === 0 ? `لا توجد ${noun} حاليًا.` : 'لا توجد نتائج بهذه التصفية.'}
            </p>
            {filtered ? (
              <button
                type="button"
                onClick={() => setFilter(NO_FILTER)}
                className="mt-3 text-sm font-bold text-raed-orange-deep hover:underline"
              >
                عرض كل {noun}
              </button>
            ) : null}
          </div>
        ) : (
          groups.map((g) => {
            const gKey = `${tab}:${g.key}`;
            const open = filtered || expanded.has(gKey);
            const visible = open ? g.items : g.items.slice(0, PREVIEW);
            // مجموعة واحدة في تبويب الاستشارات: عنوانها مكرر للتبويب، فيبقى لقارئ الشاشة فقط.
            const quiet = consult && groups.length === 1;
            return (
              <section key={gKey} aria-labelledby={`grp-${gKey}`} className="space-y-4">
                <h2
                  id={`grp-${gKey}`}
                  className={quiet ? 'sr-only' : 'text-xl font-extrabold sm:text-2xl'}
                >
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
                    onClick={() => setExpanded((prev) => new Set(prev).add(gKey))}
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
    </div>
  );
}

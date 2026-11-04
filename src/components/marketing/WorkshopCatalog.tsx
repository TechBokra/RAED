'use client';

import { Clock, Users } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { OfferingInterestSlot } from '@/components/forms/OfferingInterestSlot';
import { type AgeBand, ageBandLabel } from '@/lib/age';
import {
  availableGroups,
  type CatalogFilter,
  filterOfferings,
  groupOfferings,
  groupTitle,
  NO_FILTER,
} from '@/lib/offerings/catalog';
import { ageRangeLabel, OFFERING_KIND_LABELS } from '@/lib/offerings/schemas';
import type { OfferingCardData } from '@/lib/offerings/types';

type Props = {
  offerings: OfferingCardData[];
  /** صورة رأس كل مجموعة (مفتاحها المحور أو _other)، تُرسم على الخادم من مساحات «صور الموقع». */
  headerImages: Record<string, ReactNode>;
};

const BANDS: AgeBand[] = ['6-9', '10-12', '13-15', '16-18'];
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

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="w-24 shrink-0 text-sm font-semibold text-raed-green/70">{label}</span>
      {children}
    </div>
  );
}

function OfferingCard({ o }: { o: OfferingCardData }) {
  const [interestOpen, setInterestOpen] = useState(false);
  const age = ageRangeLabel(o.ageMin, o.ageMax);
  const summary = o.goal ?? o.description;
  const hasDetails = o.topics.length > 0 || o.activities.length > 0 || o.audience || o.notes;

  return (
    <article className="flex flex-col rounded-2xl border border-raed-green/10 bg-white p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="rounded-full bg-raed-orange/15 px-2.5 py-0.5 text-raed-orange-deep">
          {OFFERING_KIND_LABELS[o.kind]}
        </span>
        {age ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-raed-sand px-2.5 py-0.5">
            <Users className="h-3 w-3" aria-hidden="true" />
            {age}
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

/** كتالوج الورش والاستشارات: تصفية بالنوع والفئة العمرية والمحور، ثم مجموعات برأس مصوَّر. */
export function WorkshopCatalog({ offerings, headerImages }: Props) {
  const [filter, setFilter] = useState<CatalogFilter>(NO_FILTER);
  const set = (patch: Partial<CatalogFilter>) => setFilter((f) => ({ ...f, ...patch }));

  const shown = filterOfferings(offerings, filter);
  const groups = groupOfferings(shown);
  const filtered = filter.kind !== null || filter.band !== null || filter.group !== null;

  return (
    <div className="space-y-10">
      <div className="space-y-3 rounded-2xl border border-raed-green/10 bg-white p-4 sm:p-5">
        <FilterRow label="النوع">
          <Chip active={filter.kind === null} onClick={() => set({ kind: null })}>
            الكل
          </Chip>
          {KINDS.map((k) => (
            <Chip key={k} active={filter.kind === k} onClick={() => set({ kind: k })}>
              {k === 'workshop' ? 'ورش' : 'خدمات استشارية'}
            </Chip>
          ))}
        </FilterRow>
        <FilterRow label="عمر طفلك">
          <Chip active={filter.band === null} onClick={() => set({ band: null })}>
            الكل
          </Chip>
          {BANDS.map((b) => (
            <Chip key={b} active={filter.band === b} onClick={() => set({ band: b })}>
              {ageBandLabel(b)}
            </Chip>
          ))}
        </FilterRow>
        <FilterRow label="المحور">
          <Chip active={filter.group === null} onClick={() => set({ group: null })}>
            الكل
          </Chip>
          {availableGroups(offerings).map((g) => (
            <Chip key={g} active={filter.group === g} onClick={() => set({ group: g })}>
              {groupTitle(g).replace('المحور ', '')}
            </Chip>
          ))}
        </FilterRow>
        <p
          className="flex flex-wrap items-center gap-3 pt-1 text-sm text-raed-green/70"
          role="status"
        >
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
        groups.map((g) => (
          <section key={g.key} aria-labelledby={`grp-${g.key}`} className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-24 shrink-0 sm:w-32">{headerImages[g.key]}</div>
              <div>
                <h2 id={`grp-${g.key}`} className="text-xl font-extrabold sm:text-2xl">
                  {g.title}
                </h2>
                <p className="mt-1 text-sm text-raed-green/70">{num(g.items.length)} عرض</p>
              </div>
            </div>
            <div className="grid items-stretch gap-4 md:grid-cols-2">
              {g.items.map((o) => (
                <OfferingCard key={o.id} o={o} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

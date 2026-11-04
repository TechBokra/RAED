import type { AgeBand } from '@/lib/age';
import { DOMAIN_LABELS } from '@/lib/labels';

import type { OfferingCardData } from './types';

/** مفتاح مجموعة الورش العامة والخدمات الاستشارية (ما ليس له محور). */
export const OTHER_GROUP = '_other';

export type CatalogFilter = {
  kind: OfferingCardData['kind'] | null;
  band: AgeBand | null;
  /** مفتاح محور أو OTHER_GROUP، وnull = الكل. */
  group: string | null;
  /** بحث نصي في العنوان والهدف والوصف. */
  query: string;
};

export const NO_FILTER: CatalogFilter = { kind: null, band: null, group: null, query: '' };

export function isFiltered(f: CatalogFilter): boolean {
  return f.kind !== null || f.band !== null || f.group !== null || f.query.trim() !== '';
}

/** توحيد خفيف للبحث العربي: بلا تشكيل، والهمزات والألف المقصورة والتاء المربوطة كما يكتبها الناس. */
function normalize(text: string): string {
  return text
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase();
}

function matchesQuery(o: OfferingCardData, query: string): boolean {
  const q = normalize(query.trim());
  if (q === '') return true;
  return normalize([o.title, o.goal, o.description].filter(Boolean).join(' ')).includes(q);
}

const BAND_RANGES: Record<AgeBand, readonly [number, number]> = {
  '6-9': [6, 9],
  '10-12': [10, 12],
  '13-15': [13, 15],
  '16-18': [16, 18],
};

/** مفتاح المجموعة: المحور، أو «عامة» لما بلا محور. */
function groupKey(o: Pick<OfferingCardData, 'domain'>): string {
  return o.domain ?? OTHER_GROUP;
}

export function groupTitle(key: string): string {
  return key === OTHER_GROUP ? 'ورش عامة وخدمات استشارية' : `المحور ${DOMAIN_LABELS[key] ?? key}`;
}

/** ترتيب ثابت للمجموعات: المحاور الخمسة بترتيبها المعتاد ثم العامة. غير المعروف قبل العامة. */
const GROUP_ORDER = [...Object.keys(DOMAIN_LABELS), OTHER_GROUP];
const orderOf = (key: string) => {
  const i = GROUP_ORDER.indexOf(key);
  return i === -1 ? GROUP_ORDER.length - 1 : i;
};

/**
 * هل يلائم العرض الفئة العمرية؟ التقاطع يكفي (ورشة 8–12 تظهر لفئة 6–9 وفئة 10–12).
 * ما بلا عمر (الاستشارات: موجَّهة للوالد) لا يُستبعد بالعمر.
 */
export function matchesBand(
  o: Pick<OfferingCardData, 'ageMin' | 'ageMax'>,
  band: AgeBand,
): boolean {
  if (o.ageMin === null || o.ageMax === null) return true;
  const [lo, hi] = BAND_RANGES[band];
  return o.ageMin <= hi && o.ageMax >= lo;
}

export function filterOfferings(items: OfferingCardData[], f: CatalogFilter): OfferingCardData[] {
  return items.filter(
    (o) =>
      (f.kind === null || o.kind === f.kind) &&
      (f.band === null || matchesBand(o, f.band)) &&
      (f.group === null || groupKey(o) === f.group) &&
      matchesQuery(o, f.query),
  );
}

/** عدّادات الشرائح: كل بُعد يُعدّ تحت بقية الشروط دون شرطه هو، فيرى الزائر ما سيجده لو اختاره. */
export function facetCounts(
  items: OfferingCardData[],
  f: CatalogFilter,
): { kind: Record<string, number>; group: Record<string, number> } {
  const tally = (list: OfferingCardData[], key: (o: OfferingCardData) => string) => {
    const out: Record<string, number> = {};
    for (const o of list) out[key(o)] = (out[key(o)] ?? 0) + 1;
    return out;
  };
  return {
    kind: tally(filterOfferings(items, { ...f, kind: null }), (o) => o.kind),
    group: tally(filterOfferings(items, { ...f, group: null }), groupKey),
  };
}

/** يجمع في مجموعات مرتبة؛ ترتيب العناصر داخل المجموعة كما وصلت (sort_order من القاعدة). */
export function groupOfferings(
  items: OfferingCardData[],
): { key: string; title: string; items: OfferingCardData[] }[] {
  const map = new Map<string, OfferingCardData[]>();
  for (const o of items) map.set(groupKey(o), [...(map.get(groupKey(o)) ?? []), o]);
  return [...map.entries()]
    .sort(([a], [b]) => orderOf(a) - orderOf(b))
    .map(([key, list]) => ({ key, title: groupTitle(key), items: list }));
}

/** المجموعات الموجودة فعلًا في البيانات (لا شريحة تصفية لمحور فارغ). */
export function availableGroups(items: OfferingCardData[]): string[] {
  return groupOfferings(items).map((g) => g.key);
}

import type { AudienceGroup } from '@/lib/age';
import { DOMAIN_LABELS } from '@/lib/labels';

import type { OfferingCardData } from './types';

/** مفتاح مجموعة الورش العامة والخدمات الاستشارية (ما ليس له محور). */
export const OTHER_GROUP = '_other';

export type CatalogFilter = {
  kind: OfferingCardData['kind'] | null;
  /** الجمهور: أقل من 15 / 15 فأكثر (لا فئات عمرية في الواجهة العامة). */
  audience: AudienceGroup | null;
  /** مفتاح محور أو OTHER_GROUP، وnull = الكل. */
  group: string | null;
  /** بحث نصي في العنوان والهدف والوصف. */
  query: string;
};

export const NO_FILTER: CatalogFilter = { kind: null, audience: null, group: null, query: '' };

export function isFiltered(f: CatalogFilter): boolean {
  return f.kind !== null || f.audience !== null || f.group !== null || f.query.trim() !== '';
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

/** مفتاح المجموعة: المحور، أو «عامة» لما بلا محور. */
function groupKey(o: Pick<OfferingCardData, 'domain'>): string {
  return o.domain ?? OTHER_GROUP;
}

/** عنوان المجموعة؛ «العامة» تُسمّى بحسب التبويب (ورش عامة، أو خدمات استشارية)، وبلا تبويب تجمع الاثنين. */
export function groupTitle(key: string, kind: OfferingCardData['kind'] | null = null): string {
  if (key !== OTHER_GROUP) return `المحور ${DOMAIN_LABELS[key] ?? key}`;
  if (kind === 'workshop') return 'ورش عامة';
  if (kind === 'consultation') return 'خدمات استشارية';
  return 'ورش عامة وخدمات استشارية';
}

/** ترتيب ثابت للمجموعات: المحاور الخمسة بترتيبها المعتاد ثم العامة. غير المعروف قبل العامة. */
const GROUP_ORDER = [...Object.keys(DOMAIN_LABELS), OTHER_GROUP];
const orderOf = (key: string) => {
  const i = GROUP_ORDER.indexOf(key);
  return i === -1 ? GROUP_ORDER.length - 1 : i;
};

/**
 * هل يلائم العرض الجمهور؟ «أقل من 15» إن بدأ عمره دون 15، و«15 فأكثر» إن بلغ سقفه 15.
 * ورشة 13–18 تظهر في الاثنين. ما بلا عمر (الاستشارات: موجَّهة للوالد) لا يُستبعد.
 */
export function matchesAudience(
  o: Pick<OfferingCardData, 'ageMin' | 'ageMax'>,
  audience: AudienceGroup,
): boolean {
  if (o.ageMin === null || o.ageMax === null) return true;
  return audience === 'under15' ? o.ageMin < 15 : o.ageMax >= 15;
}

export function filterOfferings(items: OfferingCardData[], f: CatalogFilter): OfferingCardData[] {
  return items.filter(
    (o) =>
      (f.kind === null || o.kind === f.kind) &&
      (f.audience === null || matchesAudience(o, f.audience)) &&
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
  kind: OfferingCardData['kind'] | null = null,
): { key: string; title: string; items: OfferingCardData[] }[] {
  const map = new Map<string, OfferingCardData[]>();
  for (const o of items) map.set(groupKey(o), [...(map.get(groupKey(o)) ?? []), o]);
  return [...map.entries()]
    .sort(([a], [b]) => orderOf(a) - orderOf(b))
    .map(([key, list]) => ({ key, title: groupTitle(key, kind), items: list }));
}

/** المجموعات الموجودة فعلًا في البيانات (لا شريحة تصفية لمحور فارغ). */
export function availableGroups(items: OfferingCardData[]): string[] {
  return groupOfferings(items).map((g) => g.key);
}

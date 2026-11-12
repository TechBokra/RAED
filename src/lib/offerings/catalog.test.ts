import { describe, expect, it } from 'vitest';

import {
  availableGroups,
  facetCounts,
  filterOfferings,
  groupOfferings,
  groupTitle,
  isFiltered,
  matchesAudience,
  NO_FILTER,
  OTHER_GROUP,
} from './catalog';
import type { OfferingCardData } from './types';

// بيانات اختبار صريحة داخل الاختبار فقط.
const item = (over: Partial<OfferingCardData>): OfferingCardData => ({
  id: 'x',
  kind: 'workshop',
  title: 't',
  domain: null,
  category: null,
  ageMin: 6,
  ageMax: 9,
  audience: null,
  goal: null,
  description: null,
  topics: [],
  activities: [],
  durationNote: null,
  notes: null,
  ...over,
});

describe('matchesAudience', () => {
  it('أقل من 15: يبدأ عمره دون 15', () => {
    expect(matchesAudience(item({ ageMin: 6, ageMax: 9 }), 'under15')).toBe(true);
    expect(matchesAudience(item({ ageMin: 6, ageMax: 9 }), 'from15')).toBe(false);
  });
  it('15 فأكثر: يبلغ سقفه 15', () => {
    expect(matchesAudience(item({ ageMin: 16, ageMax: 18 }), 'from15')).toBe(true);
    expect(matchesAudience(item({ ageMin: 16, ageMax: 18 }), 'under15')).toBe(false);
  });
  it('الفئة العابرة للحد تظهر في الجهتين', () => {
    expect(matchesAudience(item({ ageMin: 13, ageMax: 18 }), 'under15')).toBe(true);
    expect(matchesAudience(item({ ageMin: 13, ageMax: 18 }), 'from15')).toBe(true);
    expect(matchesAudience(item({ ageMin: 13, ageMax: 15 }), 'from15')).toBe(true);
  });
  it('بلا عمر لا يُستبعد', () => {
    expect(matchesAudience(item({ ageMin: null, ageMax: null }), 'from15')).toBe(true);
  });
});

describe('filterOfferings', () => {
  const all = [
    item({ id: 'a', domain: 'psychological' }),
    item({ id: 'b', domain: 'social', ageMin: 13, ageMax: 18 }),
    item({ id: 'c', kind: 'consultation', ageMin: null, ageMax: null }),
  ];
  const ids = (xs: OfferingCardData[]) => xs.map((o) => o.id);

  it('بلا تصفية يرجع الكل', () => {
    expect(ids(filterOfferings(all, NO_FILTER))).toEqual(['a', 'b', 'c']);
  });
  it('يجمع الشروط', () => {
    expect(
      ids(filterOfferings(all, { ...NO_FILTER, kind: 'workshop', audience: 'from15' })),
    ).toEqual(['b']);
    expect(ids(filterOfferings(all, { ...NO_FILTER, group: OTHER_GROUP }))).toEqual(['c']);
    expect(ids(filterOfferings(all, { ...NO_FILTER, kind: 'consultation' }))).toEqual(['c']);
  });
});

describe('groupOfferings', () => {
  it('يرتب المحاور بترتيبها المعتاد والعامة أخيرًا', () => {
    const groups = groupOfferings([
      item({ id: '1' }),
      item({ id: '2', domain: 'health' }),
      item({ id: '3', domain: 'psychological' }),
      item({ id: '4', domain: 'health' }),
    ]);
    expect(groups.map((g) => g.key)).toEqual(['psychological', 'health', OTHER_GROUP]);
    expect(groups[1]?.items.map((o) => o.id)).toEqual(['2', '4']);
    expect(groups[1]?.title).toBe('المحور صحي');
    expect(groups[2]?.title).toBe('ورش عامة وخدمات استشارية');
  });
  it('availableGroups لا يذكر إلا الموجود', () => {
    expect(availableGroups([item({ domain: 'social' })])).toEqual(['social']);
  });
});

describe('عناوين المجموعات بحسب التبويب', () => {
  it('«العامة» تُسمّى بحسب النوع، وبلا نوع تجمع الاثنين', () => {
    expect(groupTitle(OTHER_GROUP, 'workshop')).toBe('ورش عامة');
    expect(groupTitle(OTHER_GROUP, 'consultation')).toBe('خدمات استشارية');
    expect(groupTitle(OTHER_GROUP)).toBe('ورش عامة وخدمات استشارية');
    expect(groupTitle('social', 'consultation')).toBe('المحور اجتماعي');
  });
  it('groupOfferings يمرّر النوع إلى العنوان', () => {
    const c = item({ id: 'c', kind: 'consultation', domain: null, ageMin: null, ageMax: null });
    expect(groupOfferings([c], 'consultation')[0]?.title).toBe('خدمات استشارية');
  });
});

describe('البحث والعدّادات', () => {
  const all = [
    item({ id: 'a', title: 'أنا ومشاعري', domain: 'psychological' }),
    item({ id: 'b', title: 'قوتي', description: 'ثقة بالنفس', domain: 'psychological' }),
    item({ id: 'c', kind: 'consultation', title: 'تحليل سلوك', domain: null }),
  ];
  const ids = (xs: OfferingCardData[]) => xs.map((o) => o.id);

  it('يبحث في العنوان والوصف مع توحيد الهمزات والتاء المربوطة', () => {
    expect(ids(filterOfferings(all, { ...NO_FILTER, query: 'انا' }))).toEqual(['a']);
    expect(ids(filterOfferings(all, { ...NO_FILTER, query: 'ثقه' }))).toEqual(['b']);
    expect(ids(filterOfferings(all, { ...NO_FILTER, query: '  ' }))).toHaveLength(3);
  });
  it('isFiltered يتجاهل الفراغ', () => {
    expect(isFiltered(NO_FILTER)).toBe(false);
    expect(isFiltered({ ...NO_FILTER, query: ' ' })).toBe(false);
    expect(isFiltered({ ...NO_FILTER, audience: 'under15' })).toBe(true);
  });
  it('عدّاد كل بُعد يستثني شرطه هو', () => {
    const c = facetCounts(all, { ...NO_FILTER, kind: 'consultation' });
    expect(c.kind).toEqual({ workshop: 2, consultation: 1 });
    expect(c.group).toEqual({ _other: 1 });
  });
});

import { describe, expect, it } from 'vitest';

import {
  availableGroups,
  filterOfferings,
  groupOfferings,
  matchesBand,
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

describe('matchesBand', () => {
  it('التقاطع يكفي', () => {
    expect(matchesBand(item({ ageMin: 8, ageMax: 12 }), '6-9')).toBe(true);
    expect(matchesBand(item({ ageMin: 8, ageMax: 12 }), '10-12')).toBe(true);
    expect(matchesBand(item({ ageMin: 8, ageMax: 12 }), '13-15')).toBe(false);
  });
  it('الحدود شاملة', () => {
    expect(matchesBand(item({ ageMin: 9, ageMax: 9 }), '6-9')).toBe(true);
    expect(matchesBand(item({ ageMin: 10, ageMax: 10 }), '6-9')).toBe(false);
  });
  it('بلا عمر لا يُستبعد', () => {
    expect(matchesBand(item({ ageMin: null, ageMax: null }), '16-18')).toBe(true);
  });
});

describe('filterOfferings', () => {
  const all = [
    item({ id: 'a', domain: 'psychological' }),
    item({ id: 'b', domain: 'social', ageMin: 13, ageMax: 15 }),
    item({ id: 'c', kind: 'consultation', ageMin: null, ageMax: null }),
  ];
  const ids = (xs: OfferingCardData[]) => xs.map((o) => o.id);

  it('بلا تصفية يرجع الكل', () => {
    expect(ids(filterOfferings(all, NO_FILTER))).toEqual(['a', 'b', 'c']);
  });
  it('يجمع الشروط', () => {
    expect(ids(filterOfferings(all, { ...NO_FILTER, kind: 'workshop', band: '13-15' }))).toEqual([
      'b',
    ]);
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

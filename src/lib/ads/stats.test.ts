import { describe, expect, it } from 'vitest';

import { type AdStatRow, clickRate, NO_STATS, summarizeAdStats } from './stats';

const rows: AdStatRow[] = [
  { adId: 'a', day: '2026-11-04', placement: 'home:mid', impressions: 100, clicks: 4 },
  { adId: 'a', day: '2026-11-01', placement: 'home:mid', impressions: 50, clicks: 1 },
  { adId: 'a', day: '2026-10-20', placement: 'pricing:mid', impressions: 30, clicks: 0 },
  { adId: 'b', day: '2026-11-03', placement: 'about:mid', impressions: 10, clicks: 0 },
  { adId: 'a', day: '2026-11-04', placement: 'other', impressions: 0, clicks: 2 },
];

describe('clickRate', () => {
  it('نسبة بخانة عشرية، وبلا ظهور = null', () => {
    expect(clickRate(200, 5)).toBe(2.5);
    expect(clickRate(3, 1)).toBe(33.3);
    expect(clickRate(0, 4)).toBeNull();
  });
});

describe('summarizeAdStats', () => {
  const m = summarizeAdStats(rows, '2026-11-04');
  it('إجمالي كل إعلان وآخر 7 أيام', () => {
    expect(m.get('a')).toMatchObject({
      impressions: 180,
      clicks: 7,
      last7: { impressions: 150, clicks: 7 },
    });
    expect(m.get('b')?.impressions).toBe(10);
  });
  it('التوزيع على الصفحات مرتبًا بالأكثر نشاطًا', () => {
    expect(m.get('a')?.byPlacement.map((p) => p.placement)).toEqual([
      'home:mid',
      'pricing:mid',
      'other',
    ]);
    expect(m.get('a')?.byPlacement[0]).toEqual({
      placement: 'home:mid',
      impressions: 150,
      clicks: 5,
    });
  });
  it('الإجمالي العام تحت *', () => {
    expect(m.get('*')).toMatchObject({ impressions: 190, clicks: 7 });
  });
  it('بلا صفوف: لا شيء ويبقى NO_STATS صفريًا', () => {
    expect(summarizeAdStats([], '2026-11-04').size).toBe(0);
    expect(NO_STATS.impressions).toBe(0);
  });
});

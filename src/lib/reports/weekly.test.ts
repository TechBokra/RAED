import { describe, expect, it } from 'vitest';

import {
  parseMetrics,
  previousWeekStart,
  publishReportSchema,
  weekEnd,
  weekStartFor,
} from './weekly';

describe('أسبوع التقرير (السبت–الجمعة)', () => {
  it('بداية الأسبوع لكل أيامه', () => {
    expect(weekStartFor('2026-11-07')).toBe('2026-11-07'); // سبت
    expect(weekStartFor('2026-11-08')).toBe('2026-11-07'); // أحد
    expect(weekStartFor('2026-11-13')).toBe('2026-11-07'); // جمعة
    expect(weekStartFor('2026-11-14')).toBe('2026-11-14');
  });
  it('عبر حدود الشهر والسنة', () => {
    expect(weekStartFor('2027-01-01')).toBe('2026-12-26');
    expect(weekEnd('2026-12-26')).toBe('2027-01-01');
  });
  it('الأسبوع الماضي كاملًا', () => {
    expect(previousWeekStart('2026-11-14')).toBe('2026-11-07');
    expect(previousWeekStart('2026-11-18')).toBe('2026-11-07');
  });
  it('تاريخ غير صالح', () => {
    expect(weekStartFor('2026-02-30')).toBeNull();
    expect(weekStartFor('x')).toBeNull();
    expect(previousWeekStart('')).toBeNull();
    expect(weekEnd('2026-13-01')).toBeNull();
  });
});

describe('قراءة المقاييس', () => {
  it('يملأ الناقص بأصفار ولا يرمي', () => {
    const m = parseMetrics({});
    expect(m.sessions_total).toBe(0);
    expect(m.sessions).toEqual([]);
    expect(m.badges).toEqual([]);
    expect(m.participation_avg).toBeNull();
  });
  it('يقرأ مقاييس القاعدة', () => {
    const m = parseMetrics({
      sessions_total: 2,
      sessions_present: 1,
      participation_avg: 4,
      points_earned: 25,
      badges: ['البداية'],
      sessions: [{ position: 1, title: 'جلسة 1', attendance: 'present' }],
    });
    expect(m.sessions[0]?.title).toBe('جلسة 1');
    expect(m.points_earned).toBe(25);
  });
  it('قيم فاسدة تتحول لافتراضية', () => {
    expect(parseMetrics({ sessions_total: 'x', badges: 5 }).sessions_total).toBe(0);
    expect(parseMetrics(null).badges).toEqual([]);
  });
});

describe('نشر التقرير', () => {
  const id = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
  it('التوصية اختيارية ومحدودة', () => {
    expect(publishReportSchema.safeParse({ reportId: id }).success).toBe(true);
    expect(publishReportSchema.safeParse({ reportId: id, note: 'ا'.repeat(2001) }).success).toBe(
      false,
    );
    expect(publishReportSchema.safeParse({ reportId: 'x' }).success).toBe(false);
  });
});

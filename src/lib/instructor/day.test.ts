import { describe, expect, it } from 'vitest';

import { type DaySession, planDay } from './day';

const s = (id: string, scheduledAt: string, over: Partial<DaySession> = {}): DaySession => ({
  id,
  scheduledAt,
  status: 'scheduled',
  hasReport: false,
  ...over,
});

// 12 نوفمبر 2026، 10:00 بالقاهرة (UTC+2) = 08:00Z
const NOW = new Date('2026-11-12T08:00:00Z');

describe('planDay', () => {
  it('يفصل التقارير المطلوبة عن اليوم وما بعده، مرتّبة', () => {
    const plan = planDay(
      [
        s('later2', '2026-11-20T12:00:00Z'),
        s('today2', '2026-11-12T16:00:00Z'),
        s('past', '2026-11-11T12:00:00Z'),
        s('today1', '2026-11-12T11:00:00Z'),
        s('later1', '2026-11-13T12:00:00Z'),
      ],
      NOW,
    );
    expect(plan.pendingReports.map((x) => x.id)).toEqual(['past']);
    expect(plan.today.map((x) => x.id)).toEqual(['today1', 'today2']);
    expect(plan.later.map((x) => x.id)).toEqual(['later1', 'later2']);
  });

  it('جلسة مضت وكُتب تقريرها أو أُلغيت لا تُطلب', () => {
    const plan = planDay(
      [
        s('done', '2026-11-11T12:00:00Z', { hasReport: true }),
        s('cancelled', '2026-11-11T13:00:00Z', { status: 'cancelled' }),
        s('completed', '2026-11-11T14:00:00Z', { status: 'completed' }),
      ],
      NOW,
    );
    expect(plan.pendingReports).toEqual([]);
    expect(plan.today).toEqual([]);
    expect(plan.later).toEqual([]);
  });

  it('حدّ اليوم بتوقيت القاهرة لا UTC', () => {
    // 22:30Z = 00:30 صباح 13 نوفمبر بالقاهرة → ليست اليوم
    const plan = planDay([s('x', '2026-11-12T22:30:00Z'), s('y', '2026-11-12T21:30:00Z')], NOW);
    expect(plan.today.map((q) => q.id)).toEqual(['y']);
    expect(plan.later.map((q) => q.id)).toEqual(['x']);
  });

  it('جلسة اليوم التي بدأت ولا تقرير لها = تقرير مطلوب لا «اليوم»', () => {
    const plan = planDay([s('started', '2026-11-12T06:00:00Z')], NOW);
    expect(plan.pendingReports.map((x) => x.id)).toEqual(['started']);
    expect(plan.today).toEqual([]);
  });
});

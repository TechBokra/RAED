import { describe, expect, it } from 'vitest';

import { parseChildProgress, percent } from './child-progress';

describe('parseChildProgress', () => {
  it('قيمة فارغة أو فاسدة: أصفار بلا انهيار', () => {
    for (const v of [null, undefined, 'x', 5, {}]) {
      const p = parseChildProgress(v);
      expect(p.enrollment).toBeNull();
      expect(p.points_total).toBe(0);
      expect(p.challenges.weeks).toEqual([]);
      expect(p.review).toBeUndefined();
    }
  });
  it('يقرأ الشكل الكامل', () => {
    const p = parseChildProgress({
      enrollment: {
        id: 'e1',
        status: 'active',
        plan_name: 'خطة 12',
        started_at: null,
        sessions_planned: 12,
        sessions_completed: 3,
        sessions_upcoming: 2,
      },
      domains: [{ domain: 'social', total: 6, completed: 2 }],
      challenges: {
        answered: 9,
        correct: 7,
        streak: 3,
        weeks: [{ week_start: '2026-11-07', answered: 4, points: 40 }],
      },
      points_total: '120',
      badges: { earned: 2, available: 11 },
      review: {
        present: 3,
        absent: 1,
        objectives_met: 2,
        objectives_partial: 1,
        objectives_not_met: 0,
        participation_avg: '4.5',
      },
    });
    expect(p.enrollment?.sessions_completed).toBe(3);
    expect(p.points_total).toBe(120);
    expect(p.review?.participation_avg).toBe(4.5);
    expect(p.domains[0]?.domain).toBe('social');
  });
  it('الأرقام السالبة أو غير الصالحة تصبح صفرًا', () => {
    const p = parseChildProgress({ points_total: -4, challenges: { answered: 'x' } });
    expect(p.points_total).toBe(0);
    expect(p.challenges.answered).toBe(0);
  });
});

describe('percent', () => {
  it('حدود وتقريب', () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(5, 0)).toBe(0);
    expect(percent(9, 3)).toBe(100);
    expect(percent(-1, 3)).toBe(0);
  });
});

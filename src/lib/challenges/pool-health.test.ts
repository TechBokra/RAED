import { describe, expect, it } from 'vitest';

import { parsePoolHealth, planCoverage } from './pool-health';

describe('parsePoolHealth', () => {
  it('يقرأ الشكل الكامل', () => {
    const h = parsePoolHealth({
      min_per_session: 3,
      matrix: [
        {
          age_band: '6-9',
          domain: 'social',
          sessions: 14,
          covered_sessions: 14,
          published: 56,
          unpublished: 0,
        },
      ],
      plans: [
        {
          plan_id: 'p1',
          age_band: '6-9',
          name: 'خطة 12',
          sessions_count: 12,
          is_active: false,
          covered_sessions: 6,
          published_items: 24,
        },
      ],
      enrollments: {
        active: 2,
        without_today: 1,
        empty_pool: 0,
        low_pool: 1,
        lowest: [{ enrollment_id: 'e1', remaining: 4 }],
      },
    });
    expect(h.matrix[0]?.published).toBe(56);
    expect(h.plans[0]?.covered_sessions).toBe(6);
    expect(h.enrollments.lowest[0]?.remaining).toBe(4);
  });

  it('يتسامح مع شكل ناقص أو غير صالح', () => {
    for (const bad of [null, undefined, 'x', 5, [], {}]) {
      const h = parsePoolHealth(bad);
      expect(h.matrix).toEqual([]);
      expect(h.plans).toEqual([]);
      expect(h.enrollments.active).toBe(0);
      expect(h.min_per_session).toBe(3);
    }
  });
});

describe('planCoverage', () => {
  it('كاملة وجزئية وصفر', () => {
    expect(planCoverage({ sessions_count: 12, covered_sessions: 12 })).toEqual({
      level: 'full',
      percent: 100,
    });
    expect(planCoverage({ sessions_count: 12, covered_sessions: 6 })).toEqual({
      level: 'partial',
      percent: 50,
    });
    expect(planCoverage({ sessions_count: 36, covered_sessions: 0 })).toEqual({
      level: 'none',
      percent: 0,
    });
    expect(planCoverage({ sessions_count: 0, covered_sessions: 0 }).level).toBe('none');
  });
});

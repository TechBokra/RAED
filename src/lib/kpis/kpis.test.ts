import { describe, expect, it } from 'vitest';

import {
  adsCtr,
  attendanceRate,
  challengeEngagement,
  funnelSteps,
  type Kpis,
  parseKpis,
  percent,
  wantsContinueRate,
} from './kpis';

const sample: Kpis = {
  generated_at: '2026-11-06T10:00:00Z',
  people: { guardians: 10, guardians_7d: 2, guardians_30d: 6, children: 12, children_30d: 7 },
  funnel: { guardians: 10, with_child: 8, intro: 4, enrolled: 3, paid: 2 },
  money: { confirmed_30d: 7200, confirmed_total: 14400, awaiting: 600, overdue: 1728 },
  sessions: {
    completed_30d: 18,
    missed_student_30d: 1,
    missed_instructor_30d: 1,
    cancelled_30d: 3,
    upcoming_7d: 5,
  },
  engagement: { active_children: 4, answered_7d: 20, answering_7d: 3 },
  satisfaction: { feedback_30d: 10, understanding: 4.5, comfort: 4.8, wants_continue: 9 },
  ads: { impressions_30d: 2000, clicks_30d: 30 },
};

describe('parseKpis', () => {
  it('يقبل الشكل الصحيح ويسمح بمتوسط فارغ', () => {
    expect(parseKpis(sample)).toEqual(sample);
    const noFeedback = {
      ...sample,
      satisfaction: { ...sample.satisfaction, understanding: null, comfort: null },
    };
    expect(parseKpis(noFeedback)).not.toBeNull();
  });

  it('يرفض شكلًا ناقصًا أو غير متوقع بدل عرض أرقام مشكوك فيها', () => {
    expect(parseKpis(null)).toBeNull();
    expect(parseKpis({ ...sample, funnel: { guardians: 1 } })).toBeNull();
    expect(parseKpis('x')).toBeNull();
  });
});

describe('percent', () => {
  it('يقرّب، ويعيد null حين المقام صفر', () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(2, 3)).toBe(67);
    expect(percent(0, 0)).toBeNull();
  });
});

describe('funnelSteps', () => {
  it('خمس خطوات بنسبة كل خطوة من سابقتها', () => {
    const steps = funnelSteps(sample);
    expect(steps.map((s) => s.value)).toEqual([10, 8, 4, 3, 2]);
    expect(steps.map((s) => s.fromPrevious)).toEqual([null, 80, 50, 75, 67]);
  });

  it('بلا بيانات: لا نسب مضلِّلة', () => {
    const empty = {
      ...sample,
      funnel: { guardians: 0, with_child: 0, intro: 0, enrolled: 0, paid: 0 },
    };
    expect(funnelSteps(empty).every((s) => s.fromPrevious === null)).toBe(true);
  });
});

describe('المؤشرات المشتقة', () => {
  it('الحضور والتفاعل والنقر والاستمرار', () => {
    expect(attendanceRate(sample)).toBe(90);
    expect(challengeEngagement(sample)).toBe(75);
    expect(adsCtr(sample)).toBe(1.5);
    expect(wantsContinueRate(sample)).toBe(90);
  });

  it('بلا ظهور إعلانات أو تقييمات: null', () => {
    const none = {
      ...sample,
      ads: { impressions_30d: 0, clicks_30d: 0 },
      satisfaction: { ...sample.satisfaction, feedback_30d: 0, wants_continue: 0 },
    };
    expect(adsCtr(none)).toBeNull();
    expect(wantsContinueRate(none)).toBeNull();
  });
});

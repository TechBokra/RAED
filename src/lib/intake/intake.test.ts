import { describe, expect, it } from 'vitest';

import {
  COACH_ITEM_IDS,
  COACH_ITEMS,
  INTAKE_DOMAINS,
  PARENT_ITEM_IDS,
  PARENT_ITEMS,
} from './questionnaire';
import {
  coachObservationSchema,
  collectRatings,
  intakeSchema,
  requestIntroSchema,
  scheduleIntroSchema,
} from './schemas';
import { scoreParentRatings, suggestStartDomains, toRatings } from './scoring';

const uuid = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const all = (ids: readonly string[], v: number) => Object.fromEntries(ids.map((id) => [id, v]));

describe('الاستبيان', () => {
  it('4 بنود لكل محور من الخمسة ومعرّفات فريدة', () => {
    expect(PARENT_ITEMS).toHaveLength(20);
    expect(new Set(PARENT_ITEM_IDS).size).toBe(20);
    for (const d of INTAKE_DOMAINS)
      expect(PARENT_ITEMS.filter((i) => i.domain === d)).toHaveLength(4);
    expect(new Set(COACH_ITEM_IDS).size).toBe(COACH_ITEMS.length);
  });
});

describe('التقدير', () => {
  it('متوسط كل محور وفئته', () => {
    const r = { ...all(PARENT_ITEM_IDS, 3), psy1: 1, psy2: 1, psy3: 2, psy4: 1 };
    const scores = scoreParentRatings(r);
    expect(scores).toHaveLength(5);
    expect(scores.find((s) => s.domain === 'psychological')).toEqual({
      domain: 'psychological',
      average: 1.25,
      band: 'needs_support',
    });
    expect(scores.find((s) => s.domain === 'social')?.band).toBe('strong');
  });
  it('الحدود: 2 في نمو، 3 نقطة قوة', () => {
    expect(scoreParentRatings(all(PARENT_ITEM_IDS, 2))[0]?.band).toBe('developing');
    expect(scoreParentRatings(all(PARENT_ITEM_IDS, 3))[0]?.band).toBe('strong');
  });
  it('محور بلا إجابات يُهمل، وقيم خارج المدى تُتجاهل', () => {
    const scores = scoreParentRatings({ psy1: 4, psy2: 9, soc1: 0 });
    expect(scores).toEqual([{ domain: 'psychological', average: 4, band: 'strong' }]);
  });
  it('الاقتراح: أقل محورين', () => {
    const r = {
      ...all(PARENT_ITEM_IDS, 4),
      hea1: 1,
      hea2: 1,
      hea3: 1,
      hea4: 1,
      soc1: 2,
      soc2: 2,
      soc3: 2,
      soc4: 2,
    };
    expect(suggestStartDomains(scoreParentRatings(r))).toEqual(['health', 'social']);
  });
});

describe('المخططات', () => {
  it('الاستبيان يشترط كل البنود', () => {
    const ok = intakeSchema.safeParse({ childId: uuid, ratings: all(PARENT_ITEM_IDS, 3) });
    expect(ok.success).toBe(true);
    const partial = intakeSchema.safeParse({ childId: uuid, ratings: { psy1: 3 } });
    expect(partial.success).toBe(false);
    const bad = intakeSchema.safeParse({
      childId: uuid,
      ratings: { ...all(PARENT_ITEM_IDS, 3), psy1: 5 },
    });
    expect(bad.success).toBe(false);
  });
  it('الطلب والجدولة', () => {
    expect(requestIntroSchema.safeParse({ childId: uuid }).success).toBe(true);
    expect(requestIntroSchema.safeParse({ childId: uuid, note: 'ا'.repeat(501) }).success).toBe(
      false,
    );
    const base = { requestId: uuid, instructorId: uuid, scheduledAt: '2026-11-10T15:00:00+02:00' };
    expect(scheduleIntroSchema.safeParse(base).success).toBe(true);
    expect(scheduleIntroSchema.safeParse({ ...base, meetingUrl: 'http://x.test' }).success).toBe(
      false,
    );
    expect(scheduleIntroSchema.safeParse({ ...base, meetingUrl: '' }).success).toBe(true);
    expect(scheduleIntroSchema.safeParse({ ...base, scheduledAt: 'غدًا' }).success).toBe(false);
  });
  it('ملاحظات المدرب: كل البنود وملخص مطلوب', () => {
    const base = { introId: uuid, ratings: all(COACH_ITEM_IDS, 3), summary: 'جيد' };
    expect(coachObservationSchema.safeParse(base).success).toBe(true);
    expect(coachObservationSchema.safeParse({ ...base, summary: '' }).success).toBe(false);
    expect(coachObservationSchema.safeParse({ ...base, domain: 'math' }).success).toBe(false);
    expect(coachObservationSchema.safeParse({ ...base, ratings: { rapport: 3 } }).success).toBe(
      false,
    );
  });
  it('collectRatings يقرأ r_<id> فقط', () => {
    const fd = new FormData();
    fd.set('r_psy1', '3');
    fd.set('r_psy2', '');
    fd.set('r_psy3', 'x');
    fd.set('other', '4');
    expect(collectRatings(fd, PARENT_ITEM_IDS)).toEqual({ psy1: 3 });
  });
});

describe('toRatings', () => {
  it('يحتفظ بالأرقام فقط ويتجاهل أي شكل آخر', () => {
    expect(toRatings({ a: 3, b: 'x', c: null, d: 1 })).toEqual({ a: 3, d: 1 });
    expect(toRatings(null)).toEqual({});
    expect(toRatings([1, 2])).toEqual({});
    expect(toRatings('x')).toEqual({});
  });
});

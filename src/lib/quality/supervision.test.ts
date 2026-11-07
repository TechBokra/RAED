import { describe, expect, it } from 'vitest';

import {
  cancelSessionSchema,
  DEFAULT_SUPERVISION,
  parseSupervisionOverview,
  supervisionFormSchema,
  trainerNeedsAttention,
} from './supervision';

const row = {
  id: 'a',
  name: 'مدرب',
  completed: 0,
  reviewedTotal: 0,
  needsFirstReview: false,
  sampleOwed: 0,
  absencesMonth: 0,
  unjustifiedMonth: 0,
};

describe('إعداد الإشراف', () => {
  it('الافتراضي هو قرار المالك: 8 / 4 / 10%', () => {
    expect(DEFAULT_SUPERVISION).toEqual({
      traineesPerSupervisor: 8,
      firstSessionsReviewed: 4,
      samplePercent: 10,
    });
  });

  it('يقبل قيمًا صالحة ويرفض خارج الحدود والكسور', () => {
    const ok = { traineesPerSupervisor: '8', firstSessionsReviewed: '4', samplePercent: '10' };
    expect(supervisionFormSchema.safeParse(ok).success).toBe(true);
    expect(supervisionFormSchema.safeParse({ ...ok, traineesPerSupervisor: '1' }).success).toBe(
      false,
    );
    expect(supervisionFormSchema.safeParse({ ...ok, firstSessionsReviewed: '11' }).success).toBe(
      false,
    );
    expect(supervisionFormSchema.safeParse({ ...ok, samplePercent: '101' }).success).toBe(false);
    expect(supervisionFormSchema.safeParse({ ...ok, samplePercent: '2.5' }).success).toBe(false);
  });
});

describe('المؤشرات', () => {
  it('يعلّم من يحتاج إجراء', () => {
    expect(trainerNeedsAttention(row)).toBe(false);
    expect(trainerNeedsAttention({ ...row, needsFirstReview: true })).toBe(true);
    expect(trainerNeedsAttention({ ...row, sampleOwed: 1 })).toBe(true);
    expect(trainerNeedsAttention({ ...row, unjustifiedMonth: 1 })).toBe(false);
    expect(trainerNeedsAttention({ ...row, unjustifiedMonth: 2 })).toBe(true);
  });

  it('يرفض ناتجًا مشوّهًا ويقبل الصحيح', () => {
    expect(parseSupervisionOverview({ nope: true })).toBeNull();
    const good = {
      config: DEFAULT_SUPERVISION,
      trainers: 3,
      supervisors: 1,
      supervisorsNeeded: 1,
      rows: [row],
    };
    expect(parseSupervisionOverview(good)?.rows).toHaveLength(1);
  });
});

describe('إلغاء المدرب', () => {
  it('السبب إلزامي وبحد أقصى', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    expect(cancelSessionSchema.safeParse({ sessionId: id, reason: 'ظ' }).success).toBe(false);
    expect(cancelSessionSchema.safeParse({ sessionId: id, reason: 'ظرف عائلي' }).success).toBe(
      true,
    );
    expect(cancelSessionSchema.safeParse({ sessionId: id, reason: 'x'.repeat(501) }).success).toBe(
      false,
    );
  });
});

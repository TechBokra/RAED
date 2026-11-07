import { describe, expect, it } from 'vitest';

import {
  DEFAULT_SAFEGUARDING,
  isOverdue,
  parseSafeguardingConfig,
  safeguardingFormSchema,
  triageFormSchema,
} from './policy';

const ID = '3f2b1c4a-9d8e-4f7a-a1b2-c3d4e5f60718';

describe('parseSafeguardingConfig', () => {
  it('الافتراضي: بلا مسؤول ولا إبلاغ تلقائي', () => {
    expect(DEFAULT_SAFEGUARDING).toEqual({
      officerId: null,
      notifyGuardianOnRed: false,
      escalationHours: 4,
    });
  });

  it('يقرأ القيمة السليمة ويرجع للافتراضي عند التلف', () => {
    const v = { officerId: ID, notifyGuardianOnRed: true, escalationHours: 6 };
    expect(parseSafeguardingConfig(v)).toEqual(v);
    expect(parseSafeguardingConfig({ ...v, escalationHours: 0 })).toEqual(DEFAULT_SAFEGUARDING);
    expect(parseSafeguardingConfig({ ...v, officerId: 'x' })).toEqual(DEFAULT_SAFEGUARDING);
    expect(parseSafeguardingConfig(null)).toEqual(DEFAULT_SAFEGUARDING);
  });
});

describe('safeguardingFormSchema', () => {
  it('المسؤول الفارغ يصير null والمهلة بين 1 و72', () => {
    const base = { notifyGuardianOnRed: 'false' };
    expect(
      safeguardingFormSchema.parse({ ...base, officerId: '', escalationHours: '4' }).officerId,
    ).toBeNull();
    expect(
      safeguardingFormSchema.safeParse({ ...base, officerId: ID, escalationHours: '0' }).success,
    ).toBe(false);
    expect(
      safeguardingFormSchema.safeParse({ ...base, officerId: ID, escalationHours: '73' }).success,
    ).toBe(false);
    expect(
      safeguardingFormSchema.safeParse({ ...base, officerId: 'x', escalationHours: '4' }).success,
    ).toBe(false);
  });
});

describe('triageFormSchema', () => {
  it('التربوية بلا ملاحظة مقبولة، والنفسية والوشيكة تحتاج توثيقًا', () => {
    expect(triageFormSchema.safeParse({ incidentId: ID, level: 'pedagogical' }).success).toBe(true);
    expect(
      triageFormSchema.safeParse({ incidentId: ID, level: 'psychological', note: 'قصير' }).success,
    ).toBe(false);
    expect(
      triageFormSchema.safeParse({ incidentId: ID, level: 'imminent', note: '' }).success,
    ).toBe(false);
    expect(
      triageFormSchema.safeParse({
        incidentId: ID,
        level: 'imminent',
        note: 'اتصلت بخط نجدة الطفل',
      }).success,
    ).toBe(true);
  });
});

describe('isOverdue', () => {
  const now = Date.parse('2026-11-08T12:00:00Z');
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();
  it('عاجل مفتوح تجاوز المهلة فقط', () => {
    expect(isOverdue({ severity: 'urgent', status: 'open', createdAt: hoursAgo(5) }, 4, now)).toBe(
      true,
    );
    expect(isOverdue({ severity: 'urgent', status: 'open', createdAt: hoursAgo(3) }, 4, now)).toBe(
      false,
    );
    expect(
      isOverdue({ severity: 'urgent', status: 'in_progress', createdAt: hoursAgo(9) }, 4, now),
    ).toBe(false);
    expect(isOverdue({ severity: 'normal', status: 'open', createdAt: hoursAgo(9) }, 4, now)).toBe(
      false,
    );
  });
});

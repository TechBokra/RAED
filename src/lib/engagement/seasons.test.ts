import { describe, expect, it } from 'vitest';

import { seasonActiveSchema, seasonFormSchema, seasonState } from './seasons';

const ok = {
  name: 'شهر رمضان',
  startsOn: '2027-02-08',
  endsOn: '2027-03-09',
  message: 'موسم خير',
};

describe('seasonFormSchema', () => {
  it('يقبل موسمًا سليمًا ويحوّل الرسالة الفارغة إلى null', () => {
    expect(seasonFormSchema.safeParse(ok).success).toBe(true);
    const r = seasonFormSchema.safeParse({ ...ok, message: '' });
    expect(r.success && r.data.message).toBeNull();
  });
  it('يرفض: اسم قصير، تاريخ مستحيل أو بصيغة خاطئة، نهاية قبل البداية، موسم أطول من 120 يومًا', () => {
    expect(seasonFormSchema.safeParse({ ...ok, name: 'ا' }).success).toBe(false);
    expect(seasonFormSchema.safeParse({ ...ok, startsOn: '2027-02-30' }).success).toBe(false);
    expect(seasonFormSchema.safeParse({ ...ok, endsOn: '9/3/2027' }).success).toBe(false);
    expect(seasonFormSchema.safeParse({ ...ok, endsOn: '2027-02-07' }).success).toBe(false);
    expect(seasonFormSchema.safeParse({ ...ok, endsOn: '2027-06-09' }).success).toBe(false);
  });
  it('يقبل موسم يوم واحد وحدّ 120 يومًا بالضبط، ويرفض رسالة من حرفين', () => {
    expect(seasonFormSchema.safeParse({ ...ok, endsOn: ok.startsOn }).success).toBe(true);
    expect(
      seasonFormSchema.safeParse({ ...ok, startsOn: '2027-01-01', endsOn: '2027-05-01' }).success,
    ).toBe(true);
    expect(
      seasonFormSchema.safeParse({ ...ok, startsOn: '2027-01-01', endsOn: '2027-05-02' }).success,
    ).toBe(false);
    expect(seasonFormSchema.safeParse({ ...ok, message: 'ab' }).success).toBe(false);
  });
  it('إيقاف/تفعيل: معرّف صالح وقيمة منطقية', () => {
    const id = '00000000-0000-4000-8000-000000000001';
    const r = seasonActiveSchema.safeParse({ id, active: 'true' });
    expect(r.success && r.data.active).toBe(true);
    expect(seasonActiveSchema.safeParse({ id: 'x', active: 'true' }).success).toBe(false);
  });
});

describe('seasonState', () => {
  it('حدّا الموسم شاملان', () => {
    expect(seasonState('2027-02-08', '2027-03-09', '2027-02-07')).toBe('upcoming');
    expect(seasonState('2027-02-08', '2027-03-09', '2027-02-08')).toBe('current');
    expect(seasonState('2027-02-08', '2027-03-09', '2027-03-09')).toBe('current');
    expect(seasonState('2027-02-08', '2027-03-09', '2027-03-10')).toBe('ended');
  });
});

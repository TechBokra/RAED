import { describe, expect, it } from 'vitest';

import { acceptJoinRequestSchema, joinRequestSchema, reviewJoinRequestSchema } from './schemas';

const valid = {
  fullName: 'نهى أحمد',
  phone: '01012345678',
  email: 'Nuha@Example.com',
  city: 'القاهرة',
  birthDate: '1990-05-01',
  gender: 'female',
  degree: 'master',
  major: 'علم نفس الطفل',
  university: 'جامعة القاهرة',
  graduationYear: '2014',
  hasExperience: 'yes',
  experienceYears: '6',
  experienceDescription: 'عملت مع أطفال المرحلة الابتدائية',
  experienceAgeBands: ['6-9'],
  domains: ['psychological', 'social'],
  preferredAgeBands: ['6-9'],
  techSkills: ['video_calls'],
  signatureName: 'نهى أحمد',
  confirmed: 'on',
};

describe('joinRequestSchema', () => {
  it('يقبل الطلب الصحيح ويطبّع البريد والهاتف', () => {
    const r = joinRequestSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.email).toBe('nuha@example.com');
      expect(r.data.phone).toBe('201012345678');
      expect(r.data.hasExperience).toBe(true);
    }
  });

  it('يرفض من هو أصغر من 21 سنة', () => {
    const young = new Date();
    young.setFullYear(young.getFullYear() - 20);
    const r = joinRequestSchema.safeParse({
      ...valid,
      birthDate: young.toISOString().slice(0, 10),
    });
    expect(r.success).toBe(false);
  });

  it('الخبرة تلزمها سنوات، وبدون خبرة لا تلزم', () => {
    expect(joinRequestSchema.safeParse({ ...valid, experienceYears: '' }).success).toBe(false);
    expect(
      joinRequestSchema.safeParse({ ...valid, hasExperience: 'no', experienceYears: '' }).success,
    ).toBe(true);
  });

  it.each([
    ['بلا إقرار', { confirmed: undefined }],
    ['هاتف سيئ', { phone: '123' }],
    ['بلا مجال', { domains: [] }],
    ['بلا فئة عمرية', { preferredAgeBands: [] }],
    ['مهارة مجهولة', { techSkills: ['hacking'] }],
    ['بريد سيئ', { email: 'x' }],
    ['سنة تخرج مستقبلية', { graduationYear: '2999' }],
  ])('يرفض: %s', (_name, patch) => {
    expect(joinRequestSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
});

describe('reviewJoinRequestSchema', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  it('الرفض يلزمه سبب', () => {
    expect(reviewJoinRequestSchema.safeParse({ requestId: id, status: 'rejected' }).success).toBe(
      false,
    );
    expect(
      reviewJoinRequestSchema.safeParse({ requestId: id, status: 'rejected', note: 'غير مستوفٍ' })
        .success,
    ).toBe(true);
    expect(reviewJoinRequestSchema.safeParse({ requestId: id, status: 'reviewing' }).success).toBe(
      true,
    );
  });
  it('القبول يلزمه معرّف صالح', () => {
    expect(acceptJoinRequestSchema.safeParse({ requestId: 'x' }).success).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';

import { faqFormSchema, newFaqSlug } from './faq';

const base = {
  category: 'general',
  question: 'ما مدة الجلسة؟',
  answer: 'أربعون دقيقة.',
  points: '',
  sortOrder: '0',
};

describe('faqFormSchema', () => {
  it('يقبل سؤالًا سليمًا ويحوّل النقاط إلى مصفوفة سطرًا لكل نقطة', () => {
    const r = faqFormSchema.safeParse({ ...base, points: 'أولًا\n\n  ثانيًا  \n' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.points).toEqual(['أولًا', 'ثانيًا']);
  });
  it('يرفض تصنيفًا مجهولًا وسؤالًا قصيرًا وأكثر من عشر نقاط', () => {
    expect(faqFormSchema.safeParse({ ...base, category: 'x' }).success).toBe(false);
    expect(faqFormSchema.safeParse({ ...base, question: 'ما؟' }).success).toBe(false);
    expect(
      faqFormSchema.safeParse({ ...base, points: Array(11).fill('نقطة').join('\n') }).success,
    ).toBe(false);
  });
});

describe('newFaqSlug', () => {
  it('معرّف لاتيني صالح لقيد القاعدة', () => {
    expect(newFaqSlug(() => 'abcdef12-3456-7890-abcd-ef1234567890')).toMatch(/^q-[a-z0-9]{10}$/);
  });
});

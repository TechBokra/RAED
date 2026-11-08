import { describe, expect, it } from 'vitest';

import { challengeEditSchema, challengeScopeStatusSchema } from './schemas';

describe('challengeScopeStatusSchema', () => {
  it('يقبل فئة أو محورًا أو كل المنصة صراحةً', () => {
    expect(challengeScopeStatusSchema.safeParse({ band: '6-9', status: 'published' }).success).toBe(
      true,
    );
    expect(
      challengeScopeStatusSchema.safeParse({ domain: 'health', status: 'draft' }).success,
    ).toBe(true);
    expect(challengeScopeStatusSchema.safeParse({ all: '1', status: 'draft' }).success).toBe(true);
  });

  it('يرفض نطاقًا فارغًا حتى لا تُمسّ كل المنصة بالخطأ', () => {
    expect(challengeScopeStatusSchema.safeParse({ status: 'published' }).success).toBe(false);
    expect(challengeScopeStatusSchema.safeParse({ all: '0', status: 'published' }).success).toBe(
      false,
    );
  });

  it('يرفض قيمًا غير معروفة', () => {
    expect(challengeScopeStatusSchema.safeParse({ band: '1-2', status: 'draft' }).success).toBe(
      false,
    );
    expect(challengeScopeStatusSchema.safeParse({ band: '6-9', status: 'reviewed' }).success).toBe(
      false,
    );
  });
});

describe('challengeEditSchema', () => {
  const base = {
    itemId: '00000000-0000-4000-8000-000000000001',
    prompt: 'ما الصحيح؟',
    explanation: '',
    difficulty: '2',
    correct: 'a',
  };

  it('يقبل تعديلًا صالحًا ويحوّل الشرح الفارغ إلى null', () => {
    const r = challengeEditSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.explanation).toBeNull();
      expect(r.data.difficulty).toBe(2);
    }
  });

  it('يرفض نصًا قصيرًا وصعوبة خارج 1..3', () => {
    expect(challengeEditSchema.safeParse({ ...base, prompt: 'س' }).success).toBe(false);
    expect(challengeEditSchema.safeParse({ ...base, difficulty: '4' }).success).toBe(false);
    expect(challengeEditSchema.safeParse({ ...base, difficulty: '0' }).success).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';

import { forgotPasswordSchema, resetPasswordSchema } from './schemas';

describe('forgotPasswordSchema', () => {
  it('يقبل بريدًا صحيحًا ويطبّعه', () => {
    expect(forgotPasswordSchema.parse({ email: '  A@Example.COM ' }).email).toBe('a@example.com');
  });
  it('يرفض بريدًا غير صالح', () => {
    expect(forgotPasswordSchema.safeParse({ email: 'abc' }).success).toBe(false);
  });
});

describe('resetPasswordSchema', () => {
  it('يقبل كلمتين متطابقتين صالحتين', () => {
    expect(
      resetPasswordSchema.safeParse({ password: 'abcdefgh1', confirm: 'abcdefgh1' }).success,
    ).toBe(true);
  });
  it('يرفض عدم التطابق ويحدد حقل التأكيد', () => {
    const r = resetPasswordSchema.safeParse({ password: 'abcdefgh1', confirm: 'abcdefgh2' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.path[0]).toBe('confirm');
  });
  it('يرفض كلمة قصيرة أو أطول من 72', () => {
    expect(resetPasswordSchema.safeParse({ password: 'short', confirm: 'short' }).success).toBe(
      false,
    );
    const long = 'a'.repeat(73);
    expect(resetPasswordSchema.safeParse({ password: long, confirm: long }).success).toBe(false);
  });
});

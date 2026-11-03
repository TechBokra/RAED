import { describe, expect, it } from 'vitest';

import { authErrorMessage } from './errors';
import { firstIssue, signInSchema, signUpSchema } from './schemas';

describe('signUpSchema', () => {
  it('يقبل بيانات صحيحة ويطبّع البريد', () => {
    const r = signUpSchema.safeParse({
      fullName: '  منى أحمد ',
      email: ' Mona@Example.COM ',
      password: '12345678',
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.email).toBe('mona@example.com');
      expect(r.data.fullName).toBe('منى أحمد');
    }
  });
  it('يرفض كلمة مرور قصيرة أو أطول من 72', () => {
    expect(
      signUpSchema.safeParse({ fullName: 'منى', email: 'a@b.co', password: '1234567' }).success,
    ).toBe(false);
    expect(
      signUpSchema.safeParse({ fullName: 'منى', email: 'a@b.co', password: 'x'.repeat(73) })
        .success,
    ).toBe(false);
  });
  it('يرفض اسمًا فارغًا وبريدًا خاطئًا ويحدّد الحقل', () => {
    const r = signUpSchema.safeParse({ fullName: ' ', email: 'x', password: '12345678' });
    expect(r.success).toBe(false);
    if (!r.success) expect(firstIssue(r.error).field).toBe('fullName');
  });
});

describe('signInSchema (اسم دخول الطفل)', () => {
  it('اسم الدخول يتحول لبريد الطفل', () => {
    const r = signInSchema.safeParse({ email: 'Raed-ab12cd', password: 'x' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe('raed-ab12cd@students.raed.app');
  });
});

describe('signInSchema', () => {
  it('يتطلب بريدًا وكلمة مرور', () => {
    expect(signInSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
    expect(signInSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
  });
});

describe('authErrorMessage', () => {
  it('لا يميّز بين بريد مجهول وكلمة خاطئة', () => {
    expect(authErrorMessage('invalid_credentials')).toMatch(/غير صحيحة/);
  });
  it('رسالة عامة لأي خطأ غير معروف (لا تسريب تفاصيل)', () => {
    expect(authErrorMessage('some_internal_thing')).toBe('تعذّر إتمام العملية. حاول مرة أخرى.');
    expect(authErrorMessage(undefined)).toBe('تعذّر إتمام العملية. حاول مرة أخرى.');
  });
});

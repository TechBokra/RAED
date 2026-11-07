import { describe, expect, it } from 'vitest';

import { cairoToday } from '@/lib/cairo-time';

import { firstIssue } from '../forms';
import { authErrorMessage } from './errors';
import { memberSignUpSchema, signInSchema, signUpSchema } from './schemas';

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

function yearsAgo(years: number): string {
  const [y, m, d] = cairoToday().split('-');
  return `${Number(y) - years}-${m}-${d}`;
}

describe('memberSignUpSchema', () => {
  const base = { fullName: 'سارة أحمد', email: 'sara@example.com', password: 'secret-pass-1' };

  it('يقبل 15 و17 و18 سنة', () => {
    for (const age of [15, 17, 18]) {
      expect(memberSignUpSchema.safeParse({ ...base, birthDate: yearsAgo(age) }).success).toBe(
        true,
      );
    }
  });

  it('يرفض الأصغر من 15 (ومنهم 13 و14) برسالة توجّه لولي الأمر', () => {
    const r = memberSignUpSchema.safeParse({ ...base, birthDate: yearsAgo(12) });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(firstIssue(r.error).field).toBe('birthDate');
      expect(r.error.issues[0]?.message).toContain('ولي أمرك');
    }
  });

  it('يرفض 13 و14 سنة (يضيفهم ولي الأمر)', () => {
    for (const age of [13, 14]) {
      expect(memberSignUpSchema.safeParse({ ...base, birthDate: yearsAgo(age) }).success).toBe(
        false,
      );
    }
  });

  it('يرفض الأكبر من 18 وتاريخًا تالفًا ومستقبليًا', () => {
    expect(memberSignUpSchema.safeParse({ ...base, birthDate: yearsAgo(25) }).success).toBe(false);
    expect(memberSignUpSchema.safeParse({ ...base, birthDate: '2015-02-31' }).success).toBe(false);
    expect(memberSignUpSchema.safeParse({ ...base, birthDate: '2999-01-01' }).success).toBe(false);
    expect(memberSignUpSchema.safeParse({ ...base, birthDate: '' }).success).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';

import {
  coachMessageSchema,
  containsContactInfo,
  hideMessageSchema,
  trainerMessageSchema,
} from './schemas';

const ID = '00000000-0000-4000-8000-000000000001';

describe('containsContactInfo (يطابق دالة القاعدة)', () => {
  it.each([
    'كلمني على 01012345678',
    'رقمي 010 1234 5678 اتصل',
    'ابعت على test@example.com',
    'زر https://x.example/abc',
    'كلمنا واتساب',
    'instagram',
    'رقم ٠١٠١٢٣٤٥٦٧٨',
    'موقعنا site.com',
  ])('يرفض: %s', (t) => {
    expect(containsContactInfo(t)).toBe(true);
  });
  it.each([
    'الجلسة يوم 12-11-2026 الساعة 5:30 مساءً',
    'أحسنتَ! أكملتَ 3 تحديات متتالية، واصل يا بطل',
    'ممكن نأجل الجلسة القادمة؟',
    'حصل على 100 نقطة',
  ])('يقبل: %s', (t) => {
    expect(containsContactInfo(t)).toBe(false);
  });
});

describe('coachMessageSchema', () => {
  it('يقصّ المسافات ويقبل النص العادي', () => {
    const r = coachMessageSchema.safeParse({ enrollmentId: ID, body: '  أحسنت يا بطل  ' });
    expect(r.success && r.data.body).toBe('أحسنت يا بطل');
  });
  it('يرفض الفارغ والطويل وبيانات التواصل', () => {
    expect(coachMessageSchema.safeParse({ enrollmentId: ID, body: '   ' }).success).toBe(false);
    expect(coachMessageSchema.safeParse({ enrollmentId: ID, body: 'ا'.repeat(501) }).success).toBe(
      false,
    );
    expect(
      coachMessageSchema.safeParse({ enrollmentId: ID, body: 'كلمني 01012345678' }).success,
    ).toBe(false);
    expect(coachMessageSchema.safeParse({ enrollmentId: 'x', body: 'مرحبا' }).success).toBe(false);
  });
});

describe('trainerMessageSchema', () => {
  it('النوع الافتراضي رسالة، والمجهول يرجع رسالة', () => {
    const a = trainerMessageSchema.safeParse({ enrollmentId: ID, body: 'مرحبا' });
    expect(a.success && a.data.kind).toBe('message');
    const b = trainerMessageSchema.safeParse({ enrollmentId: ID, body: 'مرحبا', kind: 'weird' });
    expect(b.success && b.data.kind).toBe('message');
    const c = trainerMessageSchema.safeParse({
      enrollmentId: ID,
      body: 'مرحبا',
      kind: 'meeting_request',
    });
    expect(c.success && c.data.kind).toBe('meeting_request');
  });
  it('الحد 1000 وبيانات التواصل مرفوضة', () => {
    expect(
      trainerMessageSchema.safeParse({ enrollmentId: ID, body: 'ا'.repeat(1000) }).success,
    ).toBe(true);
    expect(
      trainerMessageSchema.safeParse({ enrollmentId: ID, body: 'ا'.repeat(1001) }).success,
    ).toBe(false);
    expect(trainerMessageSchema.safeParse({ enrollmentId: ID, body: 'a@b.co' }).success).toBe(
      false,
    );
  });
});

describe('hideMessageSchema', () => {
  it('يقبل النوعين فقط', () => {
    expect(hideMessageSchema.safeParse({ kind: 'coach', id: ID, hidden: true }).success).toBe(true);
    expect(hideMessageSchema.safeParse({ kind: 'x', id: ID, hidden: true }).success).toBe(false);
  });
});

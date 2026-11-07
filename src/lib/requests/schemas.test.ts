import { describe, expect, it } from 'vitest';

import {
  cancelRequestSchema,
  decideRequestSchema,
  REQUEST_STATUS_LABELS,
  sendRequestSchema,
} from './schemas';

const ID = '11111111-1111-4111-8111-111111111111';

describe('sendRequestSchema', () => {
  it('يقبل طلب باقة وطلب ورشة بملاحظة اختيارية', () => {
    expect(sendRequestSchema.safeParse({ kind: 'plan', planId: ID }).success).toBe(true);
    const w = sendRequestSchema.safeParse({ kind: 'workshop', sessionId: ID, note: '  أحبها  ' });
    expect(w.success && w.data.note).toBe('أحبها');
  });

  it('يحوّل الملاحظة الفارغة إلى غياب', () => {
    const r = sendRequestSchema.safeParse({ kind: 'plan', planId: ID, note: '   ' });
    expect(r.success && r.data.note).toBeUndefined();
  });

  it('يرفض نوعًا ناقص الهدف أو معرّفًا فاسدًا', () => {
    expect(sendRequestSchema.safeParse({ kind: 'plan' }).success).toBe(false);
    expect(sendRequestSchema.safeParse({ kind: 'workshop', sessionId: 'x' }).success).toBe(false);
    expect(sendRequestSchema.safeParse({ kind: 'other', planId: ID }).success).toBe(false);
  });

  it('يرفض بيانات التواصل الخارجي والملاحظة الطويلة', () => {
    expect(
      sendRequestSchema.safeParse({ kind: 'plan', planId: ID, note: 'رقمي 01012345678' }).success,
    ).toBe(false);
    expect(
      sendRequestSchema.safeParse({ kind: 'plan', planId: ID, note: 'كلمني واتساب' }).success,
    ).toBe(false);
    expect(
      sendRequestSchema.safeParse({ kind: 'plan', planId: ID, note: 'ا'.repeat(301) }).success,
    ).toBe(false);
  });
});

describe('decideRequestSchema / cancelRequestSchema', () => {
  it('يحوّل yes/no إلى منطقي', () => {
    const y = decideRequestSchema.safeParse({ requestId: ID, approve: 'yes' });
    const n = decideRequestSchema.safeParse({ requestId: ID, approve: 'no', note: 'ليس الآن' });
    expect(y.success && y.data.approve).toBe(true);
    expect(n.success && n.data.approve).toBe(false);
    expect(decideRequestSchema.safeParse({ requestId: ID, approve: 'maybe' }).success).toBe(false);
  });

  it('يتحقق من معرّف الطلب', () => {
    expect(cancelRequestSchema.safeParse({ requestId: 'x' }).success).toBe(false);
    expect(cancelRequestSchema.safeParse({ requestId: ID }).success).toBe(true);
  });

  it('لكل حالة تسمية', () => {
    expect(Object.keys(REQUEST_STATUS_LABELS)).toEqual([
      'pending',
      'approved',
      'declined',
      'cancelled',
    ]);
  });
});

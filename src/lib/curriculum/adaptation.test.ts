import { describe, expect, it } from 'vitest';

import {
  adaptationCap,
  adaptationLeft,
  adaptationSettingSchema,
  decideSwapSchema,
  swapRequestSchema,
} from './adaptation';

const id = '11111111-1111-4111-8111-111111111111';

describe('adaptationCap', () => {
  it('يطابق معادلة القاعدة (floor)', () => {
    expect(adaptationCap(12, 30)).toBe(3);
    expect(adaptationCap(36, 30)).toBe(10);
    expect(adaptationCap(72, 30)).toBe(21);
    expect(adaptationCap(6, 30)).toBe(1);
    expect(adaptationCap(12, 0)).toBe(0);
  });
  it('المتبقي لا ينزل عن صفر', () => {
    expect(adaptationLeft(2, 3)).toBe(1);
    expect(adaptationLeft(4, 3)).toBe(0);
  });
});

describe('adaptationSettingSchema', () => {
  it('يقبل 0–50 صحيحة فقط', () => {
    expect(adaptationSettingSchema.safeParse({ maxPercent: '30' }).success).toBe(true);
    expect(adaptationSettingSchema.safeParse({ maxPercent: '0' }).success).toBe(true);
    expect(adaptationSettingSchema.safeParse({ maxPercent: '51' }).success).toBe(false);
    expect(adaptationSettingSchema.safeParse({ maxPercent: '12.5' }).success).toBe(false);
    expect(adaptationSettingSchema.safeParse({ maxPercent: 'x' }).success).toBe(false);
  });
});

describe('swapRequestSchema', () => {
  it('السبب إلزامي ومحدود', () => {
    expect(
      swapRequestSchema.safeParse({ sessionId: id, targetId: id, reason: 'سبب' }).success,
    ).toBe(true);
    expect(swapRequestSchema.safeParse({ sessionId: id, targetId: id, reason: 'س' }).success).toBe(
      false,
    );
    expect(
      swapRequestSchema.safeParse({ sessionId: id, targetId: id, reason: 'س'.repeat(501) }).success,
    ).toBe(false);
  });
  it('يرفض معرّفًا غير صالح', () => {
    expect(
      swapRequestSchema.safeParse({ sessionId: 'x', targetId: id, reason: 'سبب تربوي' }).success,
    ).toBe(false);
  });
});

describe('decideSwapSchema', () => {
  it('الرفض يحتاج ملاحظة والموافقة لا', () => {
    expect(decideSwapSchema.safeParse({ requestId: id, decision: 'approve' }).success).toBe(true);
    expect(decideSwapSchema.safeParse({ requestId: id, decision: 'reject' }).success).toBe(false);
    expect(
      decideSwapSchema.safeParse({ requestId: id, decision: 'reject', note: 'الأصل أنسب' }).success,
    ).toBe(true);
  });
});

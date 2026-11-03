import { describe, expect, it } from 'vitest';

import {
  checkReceiptFile,
  createEnrollmentSchema,
  paymentSettingsSchema,
  RECEIPT_MAX_BYTES,
  receiptMethodSchema,
} from './schemas';

const id = '11111111-1111-4111-8111-111111111111';

describe('createEnrollmentSchema', () => {
  it('يقبل يومًا ووقتًا صحيحين', () => {
    const r = createEnrollmentSchema.safeParse({
      childId: id,
      planId: id,
      day: '6',
      time: '17:30',
    });
    expect(r.success).toBe(true);
  });
  it('يرفض وقتًا ويومًا غير صالحين', () => {
    expect(
      createEnrollmentSchema.safeParse({ childId: id, planId: id, day: '9', time: '17:30' })
        .success,
    ).toBe(false);
    expect(
      createEnrollmentSchema.safeParse({ childId: id, planId: id, day: '6', time: '25:00' })
        .success,
    ).toBe(false);
    expect(
      createEnrollmentSchema.safeParse({ childId: 'x', planId: id, day: '6', time: '17:30' })
        .success,
    ).toBe(false);
  });
});

describe('checkReceiptFile', () => {
  it('يشتق الامتداد من النوع', () => {
    expect(checkReceiptFile({ size: 1000, type: 'image/jpeg' })).toEqual({ ok: true, ext: 'jpg' });
    expect(checkReceiptFile({ size: 1000, type: 'application/pdf' })).toEqual({
      ok: true,
      ext: 'pdf',
    });
  });
  it('يرفض النوع غير المسموح والحجم الكبير والفارغ', () => {
    expect(checkReceiptFile({ size: 1000, type: 'text/html' }).ok).toBe(false);
    expect(checkReceiptFile({ size: 1000, type: 'image/svg+xml' }).ok).toBe(false);
    expect(checkReceiptFile({ size: RECEIPT_MAX_BYTES + 1, type: 'image/png' }).ok).toBe(false);
    expect(checkReceiptFile({ size: 0, type: 'image/png' }).ok).toBe(false);
    expect(checkReceiptFile(null).ok).toBe(false);
  });
});

describe('receiptMethodSchema / paymentSettingsSchema', () => {
  it('طريقتا الدفع فقط', () => {
    expect(receiptMethodSchema.safeParse({ enrollmentId: id, method: 'instapay' }).success).toBe(
      true,
    );
    expect(receiptMethodSchema.safeParse({ enrollmentId: id, method: 'card' }).success).toBe(false);
  });
  it('رقم فودافون كاش مصري صحيح أو فارغ', () => {
    expect(paymentSettingsSchema.safeParse({ vodafoneCash: '01012345678' }).success).toBe(true);
    expect(paymentSettingsSchema.safeParse({ vodafoneCash: '' }).success).toBe(true);
    expect(paymentSettingsSchema.safeParse({ vodafoneCash: '12345' }).success).toBe(false);
  });
});

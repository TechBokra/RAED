import { describe, expect, it } from 'vitest';

import { requestDataSchema, resolveDataRequestSchema } from './schemas';

const uuid = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';

describe('requestDataSchema', () => {
  it('يقبل تصدير البيانات بلا ابن', () => {
    expect(requestDataSchema.safeParse({ kind: 'export_data' }).success).toBe(true);
  });
  it('حذف بيانات ابن يشترط اختيار الابن', () => {
    const r = requestDataSchema.safeParse({ kind: 'delete_child' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.path).toEqual(['childId']);
    expect(requestDataSchema.safeParse({ kind: 'delete_child', childId: uuid }).success).toBe(true);
  });
  it('يرفض نوعًا غير معروف وملاحظة أطول من 1000', () => {
    expect(requestDataSchema.safeParse({ kind: 'other' }).success).toBe(false);
    expect(
      requestDataSchema.safeParse({ kind: 'export_data', note: 'ا'.repeat(1001) }).success,
    ).toBe(false);
  });
});

describe('resolveDataRequestSchema', () => {
  it('الرفض يشترط سببًا', () => {
    expect(
      resolveDataRequestSchema.safeParse({ requestId: uuid, status: 'rejected' }).success,
    ).toBe(false);
    expect(
      resolveDataRequestSchema.safeParse({
        requestId: uuid,
        status: 'rejected',
        note: 'بيانات مالية يلزم حفظها',
      }).success,
    ).toBe(true);
  });
  it('لا يقبل حالة «مفتوح» كقرار', () => {
    expect(resolveDataRequestSchema.safeParse({ requestId: uuid, status: 'open' }).success).toBe(
      false,
    );
  });
});

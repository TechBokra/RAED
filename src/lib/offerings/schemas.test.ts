import { describe, expect, it } from 'vitest';

import {
  ageRangeLabel,
  expressInterestSchema,
  setInterestStatusSchema,
  setOfferingStatusSchema,
} from './schemas';

const uuid = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';

describe('مخططات الكتالوج', () => {
  it('نشر/إرجاع لمسودة فقط', () => {
    expect(
      setOfferingStatusSchema.safeParse({ offeringId: uuid, status: 'published' }).success,
    ).toBe(true);
    expect(
      setOfferingStatusSchema.safeParse({ offeringId: uuid, status: 'archived' }).success,
    ).toBe(false);
    expect(setOfferingStatusSchema.safeParse({ offeringId: 'x', status: 'draft' }).success).toBe(
      false,
    );
  });
  it('الاهتمام: الابن والملاحظة اختياريان والملاحظة محدودة', () => {
    expect(expressInterestSchema.safeParse({ offeringId: uuid }).success).toBe(true);
    expect(
      expressInterestSchema.safeParse({ offeringId: uuid, note: 'ا'.repeat(501) }).success,
    ).toBe(false);
  });
  it('معالجة الاهتمام: تم التواصل أو مغلق فقط', () => {
    expect(setInterestStatusSchema.safeParse({ interestId: uuid, status: 'new' }).success).toBe(
      false,
    );
    expect(setInterestStatusSchema.safeParse({ interestId: uuid, status: 'closed' }).success).toBe(
      true,
    );
  });
  it('نص الفئة العمرية', () => {
    expect(ageRangeLabel(6, 9)).toBe('من 6 إلى 9 سنة');
    expect(ageRangeLabel(8, 8)).toBe('8 سنوات');
    expect(ageRangeLabel(null, null)).toBeNull();
  });
});

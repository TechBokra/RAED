import { z } from 'zod';

export const OFFERING_KIND_LABELS = {
  workshop: 'ورشة',
  consultation: 'خدمة استشارية',
} as const;

export const INTEREST_STATUS_LABELS = {
  new: 'جديد',
  contacted: 'تم التواصل',
  closed: 'مغلق',
} as const;

export type InterestStatus = keyof typeof INTEREST_STATUS_LABELS;

export const setOfferingStatusSchema = z.object({
  offeringId: z.uuid('عرض غير صالح'),
  status: z.enum(['draft', 'published'], 'حالة غير صالحة'),
});

export const expressInterestSchema = z.object({
  offeringId: z.uuid('عرض غير صالح'),
  childId: z.uuid('اختر الابن').optional(),
  note: z.string().trim().max(500, 'الملاحظة طويلة (الحد 500 حرف)').optional(),
});

export const setInterestStatusSchema = z.object({
  interestId: z.uuid('طلب غير صالح'),
  status: z.enum(['contacted', 'closed'], 'حالة غير صالحة'),
});

/** «من 6 إلى 9 سنوات» / «8 سنوات» / null للاستشارات. */
export function ageRangeLabel(min: number | null, max: number | null): string | null {
  if (min === null || max === null) return null;
  return min === max ? `${min} سنوات` : `من ${min} إلى ${max} سنة`;
}

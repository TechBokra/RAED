import { z } from 'zod';

/**
 * نموذج 70/30 (قرار المالك 7 نوفمبر): التكييف داخل الجلسة يُسجَّل في التقرير، واستبدال/تبديل الجلسة ببديل من المنهج نفسه
 * (المحور نفسه) بموافقة مشرف الجودة وبسقف نسبة من الخطة. الأرقام تُحسب في القاعدة؛ هنا التحقق والتسميات فقط.
 */
export const ADAPTATION_KEY = 'curriculum.adaptation';
export const DEFAULT_MAX_PERCENT = 30;
export const MAX_PERCENT_RANGE = { min: 0, max: 50 } as const;

/** سقف الجلسات المُكيَّفة لخطة: نفس معادلة القاعدة (floor). */
export function adaptationCap(sessionsCount: number, maxPercent: number): number {
  return Math.floor((sessionsCount * maxPercent) / 100);
}

export const adaptationSettingSchema = z.object({
  maxPercent: z.coerce
    .number('نسبة التكييف: اكتب رقمًا')
    .int('نسبة التكييف: رقم صحيح')
    .min(MAX_PERCENT_RANGE.min, `نسبة التكييف: لا تقل عن ${MAX_PERCENT_RANGE.min}`)
    .max(MAX_PERCENT_RANGE.max, `نسبة التكييف: لا تزيد على ${MAX_PERCENT_RANGE.max}`),
});

export const swapRequestSchema = z.object({
  sessionId: z.uuid('جلسة غير صالحة'),
  targetId: z.uuid('اختر جلسة بديلة'),
  reason: z
    .string()
    .trim()
    .min(3, 'اكتب سببًا تربويًا مختصرًا')
    .max(500, 'السبب طويل (500 حرف كحد أقصى)'),
});

export const cancelSwapSchema = z.object({ requestId: z.uuid('طلب غير صالح') });

export const decideSwapSchema = z
  .object({
    requestId: z.uuid('طلب غير صالح'),
    decision: z.enum(['approve', 'reject'], 'اختر القرار'),
    note: z.string().trim().max(500, 'الملاحظة طويلة (500 حرف كحد أقصى)').optional(),
  })
  .superRefine((v, ctx) => {
    if (v.decision === 'reject' && !v.note) {
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'اكتب سبب الرفض للمدرب' });
    }
  });

export const SWAP_KIND_LABELS = {
  replace: 'استبدال بجلسة غير مستخدمة',
  reorder: 'تبديل موضع مع جلسة أخرى',
} as const;

export type SwapKind = keyof typeof SWAP_KIND_LABELS;

export const SWAP_STATUS_LABELS = {
  pending: 'بانتظار المشرف',
  approved: 'اعتُمد',
  rejected: 'رُفض',
  cancelled: 'سُحب',
} as const;

export type SwapStatus = keyof typeof SWAP_STATUS_LABELS;

/** هل يبقى للخطة رصيد تكييف؟ (للعرض فقط؛ القاعدة هي الحَكَم). */
export function adaptationLeft(used: number, cap: number): number {
  return Math.max(0, cap - used);
}

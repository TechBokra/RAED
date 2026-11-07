import { z } from 'zod';

/** كود الخصم: أحرف إنجليزية كبيرة وأرقام و_- (3–32). نطبّع المدخل بالأحرف الكبيرة. */
const discountCodeText = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{3,32}$/, 'الكود 3–32 حرفًا إنجليزيًا أو رقمًا (يسمح بـ - و _)');

export const createDiscountSchema = z
  .object({
    code: discountCodeText,
    kind: z.enum(['percent', 'fixed'], 'اختر نوع الخصم'),
    value: z.coerce
      .number('اكتب قيمة الخصم')
      .positive('قيمة الخصم يجب أن تكون أكبر من صفر')
      .max(1_000_000, 'القيمة كبيرة جدًا'),
    maxUses: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? Number(v) : undefined))
      .pipe(
        z
          .number('عدد الاستخدامات رقم صحيح')
          .int('عدد الاستخدامات رقم صحيح')
          .min(1, 'عدد الاستخدامات 1 على الأقل')
          .max(1_000_000)
          .optional(),
      ),
    validFrom: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ غير صالح')
      .optional(),
    // مرات استخدام الكود لكل ولي أمر: رقم، أو بلا حد.
    maxPerGuardian: z
      .string()
      .trim()
      .default('1')
      .transform((v) => (v === 'unlimited' ? null : Number(v)))
      .pipe(
        z
          .number('عدد المرات لكل ولي أمر رقم صحيح')
          .int('عدد المرات لكل ولي أمر رقم صحيح')
          .min(1, 'مرة واحدة على الأقل')
          .max(100)
          .nullable(),
      ),
    validUntil: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ غير صالح')
      .optional(),
    note: z.string().trim().max(300, 'الملاحظة طويلة جدًا (300 حرف كحد أقصى)').optional(),
  })
  .superRefine((v, ctx) => {
    if (v.validFrom && v.validUntil && v.validFrom > v.validUntil) {
      ctx.addIssue({
        code: 'custom',
        path: ['validUntil'],
        message: 'تاريخ الانتهاء قبل تاريخ البدء',
      });
    }
    if (v.kind === 'percent' && v.value > 100) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'النسبة لا تتجاوز 100%' });
    }
  });

export const setDiscountActiveSchema = z.object({
  id: z.uuid('كود غير صالح'),
  active: z.enum(['true', 'false']).transform((v) => v === 'true'),
});

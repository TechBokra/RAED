import { z } from 'zod';

/** تقرير الجلسة. نصوص التغذية للأسرة تدريبية لا علاجية، وبلا تشخيص (AI-BRIEF). */
export const sessionReportSchema = z
  .object({
    sessionId: z.uuid('جلسة غير صالحة'),
    attendance: z.enum(['present', 'absent'], 'اختر حضور الطفل'),
    participation: z.coerce.number().int().min(1).max(5).optional(),
    objectivesMet: z.enum(['not_met', 'partial', 'met']).optional(),
    summary: z.string().trim().max(4000, 'الملخص طويل جدًا (4000 حرف كحد أقصى)').optional(),
    homeRecommendation: z
      .string()
      .trim()
      .max(2000, 'التوصية طويلة جدًا (2000 حرف كحد أقصى)')
      .optional(),
    adaptationNote: z
      .string()
      .trim()
      .max(1000, 'ملاحظة التكييف طويلة جدًا (1000 حرف كحد أقصى)')
      .optional(),
  })
  .superRefine((v, ctx) => {
    if (v.attendance === 'present') {
      if (v.participation === undefined) {
        ctx.addIssue({ code: 'custom', path: ['participation'], message: 'اختر مستوى التفاعل' });
      }
      if (v.objectivesMet === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['objectivesMet'],
          message: 'اختر مدى تحقق أهداف الجلسة',
        });
      }
    }
  });

export const PARTICIPATION_LABELS = ['ضعيف', 'محدود', 'جيد', 'جيد جدًا', 'ممتاز'] as const;
export const OBJECTIVES_LABELS = {
  not_met: 'لم تتحقق',
  partial: 'تحققت جزئيًا',
  met: 'تحققت',
} as const;

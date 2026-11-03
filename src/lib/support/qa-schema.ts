import { z } from 'zod';

export const qaReviewSchema = z.object({
  sessionId: z.uuid('جلسة غير صالحة'),
  score: z.coerce
    .number('اختر تقييم الجودة')
    .int('اختر تقييم الجودة')
    .min(1, 'اختر تقييم الجودة')
    .max(5, 'اختر تقييم الجودة'),
  notes: z.string().trim().max(4000, 'الملاحظات طويلة جدًا (4000 حرف كحد أقصى)').optional(),
});

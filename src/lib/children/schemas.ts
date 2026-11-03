import { z } from 'zod';

import { ageInYears } from '@/lib/age';
import { cairoToday } from '@/lib/cairo-time';

/** نموذج إضافة ابن. الحد الأدنى من البيانات فقط: اسم وتاريخ ميلاد وجنس اختياري (AI-BRIEF 3.1). */
export const addChildSchema = z
  .object({
    fullName: z.string().trim().min(2, 'اكتب اسم الابن').max(120, 'الاسم طويل جدًا'),
    birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'اختر تاريخ الميلاد'),
    gender: z.enum(['male', 'female', '']).optional(),
  })
  .superRefine((v, ctx) => {
    const age = ageInYears(v.birthDate, cairoToday());
    if (age === null) {
      ctx.addIssue({ code: 'custom', path: ['birthDate'], message: 'تاريخ الميلاد غير صحيح' });
    } else if (age < 6 || age > 18) {
      ctx.addIssue({
        code: 'custom',
        path: ['birthDate'],
        message: 'البرامج الحالية لأعمار من 6 إلى 18 سنة.',
      });
    }
  });

export type AddChildInput = z.infer<typeof addChildSchema>;

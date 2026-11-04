import { z } from 'zod';

export const FAQ_CATEGORIES = [
  { id: 'general', label: 'عن المنصة والتدريب' },
  { id: 'sessions', label: 'الجلسات والتأجيل' },
  { id: 'privacy', label: 'الخصوصية وأمان الطفل' },
  { id: 'payment', label: 'الاشتراك وطرق الدفع' },
] as const;

export const faqFormSchema = z.object({
  id: z.uuid('سؤال غير صالح').optional(),
  category: z.enum(['general', 'sessions', 'privacy', 'payment'], 'اختر تصنيفًا'),
  question: z
    .string()
    .trim()
    .min(5, 'اكتب السؤال (5 أحرف فأكثر)')
    .max(300, 'السؤال طويل (300 حرف)'),
  answer: z.string().trim().min(5, 'اكتب الجواب').max(3000, 'الجواب طويل (3000 حرف)'),
  /** نقاط الجواب، سطر لكل نقطة. */
  points: z
    .string()
    .transform((v) =>
      v
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().max(500, 'النقطة طويلة (500 حرف)')).max(10, 'عشر نقاط كحد أقصى')),
  sortOrder: z.coerce.number().int('الترتيب رقم صحيح').min(0).max(9999).default(0),
});

/** معرّف قراءة من نص السؤال: لاتيني قصير فريد (الأسئلة العربية لا تُترجم لمعرّف). */
export function newFaqSlug(random: () => string = () => crypto.randomUUID()): string {
  return `q-${random().replaceAll('-', '').slice(0, 10)}`;
}

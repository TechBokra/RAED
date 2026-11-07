import { z } from 'zod';

/** صورة المدرب مقبولة من Cloudinary فقط (نفس قيد القاعدة). */
const AVATAR_URL_PATTERN = /^https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/image\/upload\/.+/;

export const BIO_MIN = 40;
export const BIO_MAX = 800;
export const SPECIALTIES_MAX = 6;

/** التخصصات تُكتب سطرًا لكل تخصص أو بفواصل: نُنظّف الفراغات والمكرر والفارغ ونحفظ الترتيب. */
export function parseSpecialties(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[\n,،]+/)) {
    const s = part.trim().replace(/\s+/g, ' ');
    if (s !== '' && !seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  }
  return out;
}

export const profileRequestSchema = z.object({
  bio: z
    .string()
    .trim()
    .min(BIO_MIN, `النبذة لا تقل عن ${BIO_MIN} حرفًا`)
    .max(BIO_MAX, `النبذة لا تزيد على ${BIO_MAX} حرف`),
  specialties: z
    .string()
    .transform(parseSpecialties)
    .pipe(
      z
        .array(z.string().min(2, 'كل تخصص حرفان على الأقل').max(40, 'التخصص لا يزيد على 40 حرفًا'))
        .min(1, 'اذكر تخصصًا واحدًا على الأقل')
        .max(SPECIALTIES_MAX, `ستة تخصصات كحد أقصى`),
    ),
  yearsExperience: z
    .string()
    .trim()
    .regex(/^\d{1,2}$/, 'اكتب سنوات الخبرة بالأرقام')
    .transform(Number)
    .refine((n) => n <= 60, 'سنوات الخبرة خارج الحدود'),
  avatarUrl: z
    .string()
    .trim()
    .regex(AVATAR_URL_PATTERN, 'ارفع الصورة من الزر ولا تلصق رابطًا')
    .optional(),
});

export type ProfileRequestInput = z.output<typeof profileRequestSchema>;

/** عنوان الصورة المعروض في المعاينة: يُقبل رابط Cloudinary فقط. */
export function safeAvatarUrl(url: string | null | undefined): string | null {
  return url && AVATAR_URL_PATTERN.test(url) ? url : null;
}

/** تعديل يغيّر شيئًا فعلًا عن المعتمد؟ (لإخفاء زر الإرسال عن نسخة مطابقة). */
export function profileDiffers(
  approved: { bio: string | null; specialties: string[]; yearsExperience: number | null },
  draft: { bio: string; specialties: string[]; yearsExperience: number },
): boolean {
  return (
    (approved.bio ?? '').trim() !== draft.bio.trim() ||
    approved.yearsExperience !== draft.yearsExperience ||
    approved.specialties.join('|') !== draft.specialties.join('|')
  );
}

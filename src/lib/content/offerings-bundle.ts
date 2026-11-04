import { z } from 'zod';

import raw from '@/content/offerings.json';

/**
 * حزمة كتالوج الورش والاستشارات المرفقة بالتطبيق (مصدرها وثائق المشروع عبر supabase/seed/build_offerings.py).
 * زر «استيراد الكتالوج» في لوحة الإدارة يحمّل الناقص فقط كمسودات ولا ينشر شيئًا.
 */

const DOMAINS = ['psychological', 'social', 'religious', 'personal', 'health'] as const;

const nullableText = z.string().trim().min(1).nullable();

const itemSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{3,80}$/),
  kind: z.enum(['workshop', 'consultation']),
  title: z.string().trim().min(2).max(200),
  domain: z.enum(DOMAINS).nullable(),
  category: nullableText,
  ageMin: z.number().int().min(3).max(25).nullable(),
  ageMax: z.number().int().min(3).max(25).nullable(),
  audience: nullableText,
  goal: nullableText,
  description: nullableText,
  topics: z.array(z.string().trim().min(1)),
  activities: z.array(z.string().trim().min(1)),
  durationNote: nullableText,
  priceNote: nullableText,
  notes: nullableText,
  source: z.string().trim().min(1),
  sortOrder: z.number().int().min(1),
});

export type BundleOffering = z.infer<typeof itemSchema>;

const bundleSchema = z.object({ items: z.array(itemSchema).min(1) });

/** يتحقق من شكل الحزمة (يرمي عند الفساد: الحزمة جزء من الكود وتُختبر في CI). */
export function parseOfferingsBundle(data: unknown): BundleOffering[] {
  return bundleSchema.parse(data).items;
}

export function getOfferingsBundle(): BundleOffering[] {
  return parseOfferingsBundle(raw);
}

/** ما ينقص القاعدة من الحزمة (بالـslug)؛ الموجود لا يُمسّ حتى لو عدّلته الإدارة. */
export function missingOfferings(
  bundle: readonly BundleOffering[],
  existingSlugs: ReadonlySet<string>,
): BundleOffering[] {
  return bundle.filter((o) => !existingSlugs.has(o.slug));
}

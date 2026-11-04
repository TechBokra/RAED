import { z } from 'zod';

import { cairoLocalToIso } from '@/lib/cairo-time';

/**
 * الإعلانات: الخانات والحالة والتحقق، بلا شاشة ولا قاعدة (تُستعمل في اللوحة والصفحات والاختبار).
 *
 * قواعد منصة للأطفال:
 *  • الإعلانات في الصفحات التسويقية العامة فقط؛ لا خانة في حسابات الطلاب أو المدربين أو غرف الجلسات (لا توجد خانات لها هنا أصلًا).
 *  • كل إعلان يحمل علامة «إعلان» ظاهرة، حتى لو كان المعلن هو رائد نفسها.
 *  • الصورة من سحابتنا فقط، والرابط https أو مسار داخلي؛ الهدف يُقرأ من القاعدة عند النقر لا من الرابط.
 *  • خانة بلا إعلان لا ترسم شيئًا ولا مسافة.
 */

const AD_POSITIONS = ['top', 'bottom'] as const;
export type AdPosition = (typeof AD_POSITIONS)[number];

const AD_PAGES = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'about', label: 'عن رائد' },
  { id: 'pillars', label: 'المحاور' },
  { id: 'how-it-works', label: 'كيف تعمل الجلسات' },
  { id: 'pricing', label: 'الباقات' },
  { id: 'workshops', label: 'الورش' },
  { id: 'faq', label: 'الأسئلة الشائعة' },
] as const;

export type AdPageId = (typeof AD_PAGES)[number]['id'];

const POSITION_LABELS: Record<AdPosition, string> = { top: 'أعلى الصفحة', bottom: 'أسفل الصفحة' };

export function placementKey(page: AdPageId, position: AdPosition): string {
  return `${page}:${position}`;
}

export const AD_PLACEMENTS = AD_PAGES.flatMap((page) =>
  AD_POSITIONS.map((position) => ({
    key: placementKey(page.id, position),
    label: `${page.label} — ${POSITION_LABELS[position]}`,
  })),
);

const KEYS = new Set(AD_PLACEMENTS.map((p) => p.key));

export function isAdPlacement(value: unknown): value is string {
  return typeof value === 'string' && KEYS.has(value);
}

/** يزيل المجهول والمكرر. */
export function cleanPlacements(values: readonly unknown[]): string[] {
  return [...new Set(values.filter(isAdPlacement))];
}

export type AdTiming = { isActive: boolean; startsAt: string | null; endsAt: string | null };
export type AdStatus = 'live' | 'scheduled' | 'ended' | 'paused';

export const AD_STATUS_LABELS: Record<AdStatus, string> = {
  live: 'ظاهر الآن',
  scheduled: 'مجدول',
  ended: 'انتهى',
  paused: 'موقوف',
};

/** حالة الإعلان لحظة `now` (تُمرَّر ولا تُقرأ هنا). تاريخ فاسد يُعامل كغائب. */
export function adStatus(ad: AdTiming, now: Date): AdStatus {
  if (!ad.isActive) return 'paused';
  const at = now.getTime();
  const starts = ad.startsAt ? new Date(ad.startsAt).getTime() : Number.NaN;
  const ends = ad.endsAt ? new Date(ad.endsAt).getTime() : Number.NaN;
  if (!Number.isNaN(ends) && ends <= at) return 'ended';
  if (!Number.isNaN(starts) && starts > at) return 'scheduled';
  return 'live';
}

/** المعلن داخلي إن لم يكن للإعلان رابط أو كان مسارًا داخليًا. الرابط هو الحقيقة الوحيدة. */
export function adIsInternal(linkUrl: string | null): boolean {
  const url = linkUrl?.trim();
  return !url || url.startsWith('/');
}

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v === '' ? null : v))
    .nullable();

const linkSchema = z
  .string()
  .trim()
  .max(500, 'الرابط طويل')
  .transform((v) => (v === '' ? null : v))
  .refine(
    (v) => v === null || /^https:\/\/[^\s]+$/.test(v) || /^\/([^/\s][^\s]*)?$/.test(v),
    'الرابط يبدأ بـ https:// أو بمسار داخلي مثل /pricing',
  )
  .nullable();

/** تواريخ اللوحة بتوقيت القاهرة (datetime-local) → ISO. فارغ = بلا حد. */
const cairoDate = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (v === '') return null;
    const iso = cairoLocalToIso(v);
    if (!iso) {
      ctx.addIssue({ code: 'custom', message: 'تاريخ غير صالح' });
      return z.NEVER;
    }
    return iso;
  });

export const adFormSchema = z
  .object({
    title: z.string().trim().min(2, 'اكتب عنوانًا للإعلان (حرفان فأكثر)').max(120, 'العنوان طويل'),
    advertiserName: optionalText(120, 'اسم المعلن طويل'),
    imageUrl: z.string().trim().min(1, 'ارفع صورة الإعلان'),
    imageUrlMobile: optionalText(400, 'رابط الصورة طويل'),
    linkUrl: linkSchema,
    placements: z.array(z.string()).transform(cleanPlacements),
    startsAt: cairoDate,
    endsAt: cairoDate,
  })
  .refine((v) => v.placements.length > 0, {
    message: 'اختر مكانًا واحدًا على الأقل لظهور الإعلان',
    path: ['placements'],
  })
  .refine((v) => !v.startsAt || !v.endsAt || new Date(v.endsAt) > new Date(v.startsAt), {
    message: 'يجب أن تكون النهاية بعد البداية',
    path: ['endsAt'],
  });

export type AdFormValues = z.infer<typeof adFormSchema>;

import { z } from 'zod';

/**
 * مساحات الصور في الموقع العام: سجلّ واحد لكل صورة (أين تظهر وبأي مقاس).
 *
 * المبدأ: لا صور مأخوذة من الإنترنت ولا صور مولَّدة تُعرض على أنها «رائد».
 * كل مساحة فارغة حتى ترفع الإدارة صورة حقيقية من لوحة التحكم؛ وحتى ذلك الحين تعرض الصفحة لوحة
 * زخرفية بهوية رائد (انظر SlotImage) ولا تترك فراغًا. المفاتيح تُخزَّن في القاعدة: الإضافة آمنة، والتغيير يفقد الربط.
 *
 * التخزين: صف واحد في `site_settings` بمفتاح `site.images` (عام): { [slotKey]: { url, alt } }.
 */

export const SITE_IMAGES_KEY = 'site.images';

export type SiteImageFit = 'fill' | 'contain';

export type SiteImageSlot = {
  key: string;
  label: string;
  /** أين تظهر بالضبط (للإدارة). */
  location: string;
  /** وصف المقاس المناسب للإدارة. */
  hint: string;
  /** نسبة العرض:الارتفاع التي تُقصّ عليها الصورة (fill فقط). */
  ratio?: string;
  /** العرض المستهدف بالبكسل. */
  width: number;
  fit: SiteImageFit;
  group: 'brand' | 'home' | 'pillars' | 'plans' | 'pages';
};

export const SITE_IMAGE_SLOTS = [
  {
    key: 'logo',
    label: 'شعار رائد',
    location: 'شريط التنقل في كل الصفحات العامة',
    hint: 'أفقي أو مربع، بخلفية شفافة (PNG)، ارتفاع 120 بكسل فأكثر',
    width: 240,
    fit: 'contain',
    group: 'brand',
  },
  {
    key: 'ogImage',
    label: 'صورة المشاركة',
    location: 'تظهر عند مشاركة رابط الموقع على واتساب وفيسبوك',
    hint: 'عريضة 1.91:1 — 1200×630',
    ratio: '1200:630',
    width: 1200,
    fit: 'fill',
    group: 'brand',
  },
  {
    key: 'homeHero',
    label: 'صورة الواجهة الرئيسية',
    location: 'الصفحة الرئيسية — بجوار العنوان الرئيسي',
    hint: 'أفقية 4:3 — 1200×900 أو أكبر، يُفضَّل أطفال/مدرب في جلسة حقيقية',
    ratio: '4:3',
    width: 1200,
    fit: 'fill',
    group: 'home',
  },
  {
    key: 'homeJourney',
    label: 'صورة رحلة الطفل',
    location: 'الصفحة الرئيسية — بجوار «رحلة طفلك في أربع خطوات»',
    hint: 'أفقية 4:3 — 1000×750 أو أكبر',
    ratio: '4:3',
    width: 1000,
    fit: 'fill',
    group: 'home',
  },
  {
    key: 'homeCta',
    label: 'صورة الدعوة الأخيرة',
    location: 'الصفحة الرئيسية — قبل التذييل',
    hint: 'عريضة 16:9 — 1400×788',
    ratio: '16:9',
    width: 1400,
    fit: 'fill',
    group: 'home',
  },
  {
    key: 'pillarPsychological',
    label: 'المحور النفسي',
    location: 'بطاقة المحور في الرئيسية وصفحة المحاور ورأس مجموعته في صفحة الورش',
    hint: '3:2 — 800×533',
    ratio: '3:2',
    width: 800,
    fit: 'fill',
    group: 'pillars',
  },
  {
    key: 'pillarSocial',
    label: 'المحور الاجتماعي',
    location: 'بطاقة المحور في الرئيسية وصفحة المحاور ورأس مجموعته في صفحة الورش',
    hint: '3:2 — 800×533',
    ratio: '3:2',
    width: 800,
    fit: 'fill',
    group: 'pillars',
  },
  {
    key: 'pillarReligious',
    label: 'المحور الديني والقيمي',
    location: 'بطاقة المحور في الرئيسية وصفحة المحاور ورأس مجموعته في صفحة الورش',
    hint: '3:2 — 800×533',
    ratio: '3:2',
    width: 800,
    fit: 'fill',
    group: 'pillars',
  },
  {
    key: 'pillarHealth',
    label: 'المحور الصحي',
    location: 'بطاقة المحور في الرئيسية وصفحة المحاور ورأس مجموعته في صفحة الورش',
    hint: '3:2 — 800×533',
    ratio: '3:2',
    width: 800,
    fit: 'fill',
    group: 'pillars',
  },
  {
    key: 'pillarPersonal',
    label: 'المحور الشخصي',
    location: 'بطاقة المحور في الرئيسية وصفحة المحاور ورأس مجموعته في صفحة الورش',
    hint: '3:2 — 800×533',
    ratio: '3:2',
    width: 800,
    fit: 'fill',
    group: 'pillars',
  },
  {
    key: 'planShort',
    label: 'صورة الباقة الأقصر',
    location: 'كارت أقصر باقة في صفحة الباقات (الأولى بترتيب عدد الجلسات)',
    hint: '4:3 — 800×600، صورة تعبّر عن «البداية والتجربة»',
    ratio: '4:3',
    width: 800,
    fit: 'fill',
    group: 'plans',
  },
  {
    key: 'planMid',
    label: 'صورة الباقة المتوسطة',
    location: 'كارت الباقة الثانية في صفحة الباقات',
    hint: '4:3 — 800×600، صورة تعبّر عن «الاستمرار والتقدّم»',
    ratio: '4:3',
    width: 800,
    fit: 'fill',
    group: 'plans',
  },
  {
    key: 'planLong',
    label: 'صورة الباقة الأطول',
    location: 'كارت الباقة الأطول في صفحة الباقات',
    hint: '4:3 — 800×600، صورة تعبّر عن «الرحلة الكاملة»',
    ratio: '4:3',
    width: 800,
    fit: 'fill',
    group: 'plans',
  },
  {
    key: 'heroAbout',
    label: 'ترويسة «عن رائد»',
    location: 'أعلى صفحة عن رائد',
    hint: '16:9 — 1000×563',
    ratio: '16:9',
    width: 1000,
    fit: 'fill',
    group: 'pages',
  },
  {
    key: 'heroPillars',
    label: 'ترويسة المحاور',
    location: 'أعلى صفحة المحاور',
    hint: '16:9 — 1000×563',
    ratio: '16:9',
    width: 1000,
    fit: 'fill',
    group: 'pages',
  },
  {
    key: 'heroHowItWorks',
    label: 'ترويسة «كيف تعمل الجلسات»',
    location: 'أعلى صفحة كيف تعمل الجلسات',
    hint: '16:9 — 1000×563',
    ratio: '16:9',
    width: 1000,
    fit: 'fill',
    group: 'pages',
  },
  {
    key: 'heroPricing',
    label: 'ترويسة الباقات',
    location: 'أعلى صفحة الباقات والأسعار',
    hint: '16:9 — 1000×563',
    ratio: '16:9',
    width: 1000,
    fit: 'fill',
    group: 'pages',
  },
  {
    key: 'heroWorkshops',
    label: 'ترويسة الورش',
    location: 'أعلى صفحة الورش والاستشارات',
    hint: '16:9 — 1000×563',
    ratio: '16:9',
    width: 1000,
    fit: 'fill',
    group: 'pages',
  },
  {
    key: 'workshopsGeneral',
    label: 'الورش العامة والاستشارات',
    location:
      'رأس مجموعة «ورش عامة وخدمات استشارية» في صفحة الورش (صور المحاور الخمسة من مجموعة المحاور)',
    hint: '3:2 — 800×533',
    ratio: '3:2',
    width: 800,
    fit: 'fill',
    group: 'pages',
  },
  {
    key: 'heroTrainers',
    label: 'ترويسة «مدربو رائد»',
    location: 'أعلى صفحة اعتماد المدربين',
    hint: '16:9 — 1000×563',
    ratio: '16:9',
    width: 1000,
    fit: 'fill',
    group: 'pages',
  },
  {
    key: 'heroFaq',
    label: 'ترويسة الأسئلة الشائعة',
    location: 'أعلى صفحة الأسئلة الشائعة',
    hint: '16:9 — 1000×563',
    ratio: '16:9',
    width: 1000,
    fit: 'fill',
    group: 'pages',
  },
] as const satisfies readonly SiteImageSlot[];

export type SiteImageKey = (typeof SITE_IMAGE_SLOTS)[number]['key'];

export const SITE_IMAGE_GROUP_LABELS: Record<SiteImageSlot['group'], string> = {
  brand: 'الهوية',
  home: 'الصفحة الرئيسية',
  pillars: 'المحاور الخمسة',
  plans: 'صور الباقات',
  pages: 'ترويسات الصفحات',
};

export function getImageSlot(key: string): SiteImageSlot | undefined {
  return SITE_IMAGE_SLOTS.find((s) => s.key === key);
}

export type SiteImage = { url: string; alt: string };
export type SiteImages = Partial<Record<SiteImageKey, SiteImage>>;

const storedSchema = z.object({
  url: z.string().url().max(400),
  alt: z.string().max(200),
});

/** يبني الصور من صفوف `site_settings`: المساحات المعروفة وذات القيمة السليمة فقط. */
export function parseSiteImages(rows: ReadonlyArray<{ key: string; value: unknown }>): SiteImages {
  const raw = rows.find((r) => r.key === SITE_IMAGES_KEY)?.value;
  const record = z.record(z.string(), z.unknown()).safeParse(raw);
  if (!record.success) return {};
  const out: SiteImages = {};
  for (const slot of SITE_IMAGE_SLOTS) {
    const parsed = storedSchema.safeParse(record.data[slot.key]);
    if (parsed.success) out[slot.key] = parsed.data;
  }
  return out;
}

/** يعيد القيمة المخزَّنة بعد إضافة صورة أو إزالتها (دون المساس ببقية المساحات). */
export function withSiteImage(
  current: SiteImages,
  key: SiteImageKey,
  image: SiteImage | null,
): SiteImages {
  const next: SiteImages = { ...current };
  if (image === null) delete next[key];
  else next[key] = image;
  return next;
}

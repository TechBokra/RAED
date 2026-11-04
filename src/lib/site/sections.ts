import { z } from 'zod';

/**
 * أقسام وصفحات الموقع العام التي يخفيها المالك ويُظهرها من «إدارة الموقع» دون نشر كود.
 * التخزين: صف `site.sections` في `site_settings` (عام) كائن { مفتاح: منطقي }؛ الغائب = الافتراضي.
 * الإعلانات افتراضيًا مغلقة (لا يظهر إعلان قبل أن يفتح المالك المفتاح صراحة).
 */

export const SITE_SECTIONS_KEY = 'site.sections';

export const SITE_SECTIONS = [
  {
    key: 'home.journey',
    label: 'قسم «رحلة طفلك» في الرئيسية',
    description: 'الخطوات الأربع مع صورتها.',
    default: true,
  },
  {
    key: 'home.pillars',
    label: 'قسم المحاور الخمسة في الرئيسية',
    description: 'بطاقات المحاور مع صورها.',
    default: true,
  },
  {
    key: 'home.plans',
    label: 'معاينة الباقات في الرئيسية',
    description: 'أرخص الباقات المفعَّلة من النظام.',
    default: true,
  },
  {
    key: 'page.workshops',
    label: 'صفحة الورش والاستشارات',
    description: 'عند الإيقاف تختفي الصفحة ورابطها من القائمة.',
    default: true,
  },
  {
    key: 'page.faq',
    label: 'صفحة الأسئلة الشائعة',
    description: 'عند الإيقاف تختفي الصفحة ورابطها من القائمة.',
    default: true,
  },
  {
    key: 'ads.enabled',
    label: 'عرض الإعلانات في الصفحات العامة',
    description:
      'مفتاح عام: عند الإيقاف لا يظهر أي إعلان مهما كانت حالته. لا تظهر إعلانات أبدًا داخل حسابات الطلاب أو المدربين أو غرف الجلسات.',
    default: false,
  },
] as const;

export type SiteSectionKey = (typeof SITE_SECTIONS)[number]['key'];
export type SiteSections = Record<SiteSectionKey, boolean>;

export function defaultSiteSections(): SiteSections {
  return Object.fromEntries(SITE_SECTIONS.map((s) => [s.key, s.default])) as SiteSections;
}

export function parseSiteSections(
  rows: ReadonlyArray<{ key: string; value: unknown }>,
): SiteSections {
  const sections = defaultSiteSections();
  const raw = rows.find((r) => r.key === SITE_SECTIONS_KEY)?.value;
  const stored = z.record(z.string(), z.unknown()).safeParse(raw);
  if (!stored.success) return sections;
  for (const s of SITE_SECTIONS) {
    const v = stored.data[s.key];
    if (typeof v === 'boolean') sections[s.key] = v;
  }
  return sections;
}

/** روابط القائمة العلوية التي توقفها المفاتيح. */
const NAV_SECTION_BY_HREF: Record<string, SiteSectionKey> = {
  '/workshops': 'page.workshops',
  '/faq': 'page.faq',
};

export function hiddenNavHrefs(sections: SiteSections): string[] {
  return Object.entries(NAV_SECTION_BY_HREF)
    .filter(([, key]) => !sections[key])
    .map(([href]) => href);
}

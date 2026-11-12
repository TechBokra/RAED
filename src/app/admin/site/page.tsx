import type { Metadata } from 'next';
import Link from 'next/link';

import { saveSiteSectionsAction } from '@/actions/admin/site-sections';
import { SiteSectionsForm } from '@/components/admin/SiteSectionsForm';
import { cardClass } from '@/components/ui/styles';
import { getAdminAds } from '@/data/site/ads';
import { getAdminFaq } from '@/data/site/faq';
import { getSiteImages } from '@/data/site/site-images';
import { getSiteSections } from '@/data/site/site-sections';
import { requirePermission } from '@/lib/auth/session';
import { SITE_IMAGE_SLOTS } from '@/lib/site/image-slots';

export const metadata: Metadata = { title: 'إدارة الموقع | إدارة رائد' };

export default async function AdminSitePage() {
  await requirePermission('canManageContent');
  const now = new Date();
  const [sections, images, ads, faq] = await Promise.all([
    getSiteSections(),
    getSiteImages(),
    getAdminAds(now),
    getAdminFaq(),
  ]);
  const imagesFilled = SITE_IMAGE_SLOTS.filter((s) => images[s.key]).length;
  const adsLive = ads?.filter((a) => a.status === 'live').length ?? null;
  const faqPublished = faq?.filter((f) => f.isPublished).length ?? null;

  const cards = [
    {
      href: '/admin/images',
      title: 'صور الموقع',
      status: `${imagesFilled} من ${SITE_IMAGE_SLOTS.length} مساحة بها صورة`,
      text: 'ارفع صور الشعار والصفحة الرئيسية والمحاور والترويسات.',
    },
    {
      href: '/admin/ads',
      title: 'الإعلانات',
      status:
        adsLive === null
          ? 'تعذّر التحميل'
          : `${adsLive} ظاهر الآن من ${ads?.length ?? 0}${sections['ads.enabled'] ? '' : ' (المفتاح العام مغلق)'}`,
      text: 'لافتات مجدولة بتوقيت القاهرة، تفعيل وإيقاف، وعدّاد نقرات.',
    },
    {
      href: '/admin/faq',
      title: 'الأسئلة الشائعة',
      status:
        faqPublished === null ? 'تعذّر التحميل' : `${faqPublished} منشور من ${faq?.length ?? 0}`,
      text: 'عدّل الأسئلة وأجوبتها وأخفِ ما لا تريد عرضه.',
    },
    {
      href: '/admin/offerings',
      title: 'الورش والاستشارات',
      status: 'نشر وإخفاء كل عرض',
      text: 'الكتالوج جاهز من ملفات المشروع كمسودات.',
    },
    {
      href: '/admin/plans',
      title: 'الخطط والأسعار',
      status: 'تفعيل الخطط وتعديل أسعارها',
      text: 'الخطة المفعَّلة فقط تظهر للجمهور.',
    },
    {
      href: '/admin/curriculum',
      title: 'المنهج والجلسات',
      status: 'اعتماد الجلسات',
      text: 'الجلسة المعتمدة فقط تُجدول للأطفال.',
    },
    {
      href: '/admin/challenges',
      title: 'التحديات اليومية',
      status: 'اعتماد التحديات',
      text: 'التحدي المعتمد فقط يظهر للطفل.',
    },
    {
      href: '/admin/settings',
      title: 'الإعدادات ومفاتيح الإطلاق',
      status: 'التسجيل والاشتراك والتقديم',
      text: 'فتح وإغلاق بوابات التسجيل والاشتراك وطلبات المدربين.',
    },
  ];

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-bold">إدارة الموقع</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          كل ما يراه الزائر يُدار من هنا بخاصية تفعيل وإيقاف، دون نشر كود. التغييرات تظهر فورًا.
        </p>
      </div>

      <section aria-label="لوحة المحتوى" className="grid gap-3 sm:grid-cols-2">
        {cards.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className={`${cardClass} block transition hover:border-raed-orange/50`}
          >
            <h2 className="font-bold">{c.title}</h2>
            <p className="mt-1 text-xs font-semibold text-raed-orange-deep">{c.status}</p>
            <p className="mt-2 text-sm text-raed-green/70">{c.text}</p>
          </Link>
        ))}
      </section>

      <section aria-label="أقسام الصفحات" className="space-y-3">
        <h2 className="text-lg font-bold">إظهار الأقسام والصفحات</h2>
        <SiteSectionsForm action={saveSiteSectionsAction} initial={sections} />
      </section>
    </div>
  );
}

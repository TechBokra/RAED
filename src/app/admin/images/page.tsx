import type { Metadata } from 'next';

import { saveSiteImageAction } from '@/actions/admin/site-images';
import { SiteImageForm } from '@/components/admin/SiteImageForm';
import { cardClass } from '@/components/ui/styles';
import { getSiteImages } from '@/data/site/site-images';
import { requirePermission } from '@/lib/auth/session';
import { SITE_IMAGE_GROUP_LABELS, SITE_IMAGE_SLOTS } from '@/lib/site/image-slots';

export const metadata: Metadata = { title: 'صور الموقع | إدارة رائد' };

const GROUPS = ['brand', 'home', 'pillars', 'pages'] as const;

export default async function AdminImagesPage() {
  await requirePermission('canManageContent');
  const images = await getSiteImages();
  const filled = SITE_IMAGE_SLOTS.filter((s) => images[s.key]).length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">صور الموقع</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {filled} من {SITE_IMAGE_SLOTS.length} مساحة بها صورة. المساحة الفارغة تعرض لوحة زخرفية
          بهوية رائد حتى ترفع صورتك. ارفع صورًا حقيقية للمنصة فقط، ولا ترفع صور أطفال المشتركين ولا
          أسماءهم (وعدنا لأولياء الأمور بعدم نشرها).
        </p>
      </div>
      {GROUPS.map((group) => (
        <section key={group} aria-label={SITE_IMAGE_GROUP_LABELS[group]} className="space-y-3">
          <h2 className="text-lg font-bold">{SITE_IMAGE_GROUP_LABELS[group]}</h2>
          <ul className="space-y-3">
            {SITE_IMAGE_SLOTS.filter((s) => s.group === group).map((slot) => (
              <li key={slot.key} className={cardClass}>
                <SiteImageForm
                  action={saveSiteImageAction}
                  slot={slot}
                  current={images[slot.key] ?? null}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

import type { Metadata } from 'next';
import Image from 'next/image';

import { deleteAdAction, saveAdAction, setAdActiveAction } from '@/actions/admin-ads';
import { AdForm, EMPTY_AD } from '@/components/admin/AdForm';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getAdminAds } from '@/data/ads';
import { getSiteSections } from '@/data/site-sections';
import { AD_PLACEMENTS, AD_STATUS_LABELS } from '@/lib/ads/placements';
import { requirePermission } from '@/lib/auth/session';
import { isoToCairoLocal } from '@/lib/cairo-time';
import { transformedImageUrl } from '@/lib/cloudinary';
import { formatCairoDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'الإعلانات | إدارة رائد' };

const PLACEMENT_LABELS = new Map(AD_PLACEMENTS.map((p) => [p.key, p.label]));

export default async function AdminAdsPage() {
  await requirePermission('canManageContent');
  const [ads, sections] = await Promise.all([getAdminAds(new Date()), getSiteSections()]);
  if (!ads) return <LoadError what="الإعلانات" />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">الإعلانات</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          لافتات تظهر في الصفحات العامة فقط (لا في حسابات الطلاب أو المدربين أو غرف الجلسات)، وعليها
          علامة «إعلان» دائمًا. يُنشأ الإعلان موقوفًا، وتفعّله أنت حين تريد.
        </p>
        {!sections['ads.enabled'] ? (
          <p
            role="status"
            className="mt-3 rounded-xl bg-raed-orange/10 px-4 py-3 text-sm font-semibold text-raed-orange"
          >
            مفتاح الإعلانات العام مغلق حاليًا: لا يظهر أي إعلان للزوار مهما كانت حالته. افتحه من
            «إدارة الموقع».
          </p>
        ) : null}
      </div>

      <details className={cardClass}>
        <summary className="cursor-pointer font-bold">+ إعلان جديد</summary>
        <div className="mt-4">
          <AdForm action={saveAdAction} initial={EMPTY_AD} />
        </div>
      </details>

      {ads.length === 0 ? (
        <EmptyState>لا إعلانات بعد.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {ads.map((ad) => (
            <li key={ad.id} className={cardClass}>
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="relative aspect-[6/1] w-full shrink-0 overflow-hidden rounded-lg border border-raed-green/15 sm:w-60">
                  <Image
                    src={transformedImageUrl(ad.imageUrl, {
                      width: 480,
                      ratio: '6:1',
                      fit: 'fill',
                    })}
                    alt={ad.title}
                    fill
                    unoptimized
                    sizes="15rem"
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-bold">
                    {ad.title}{' '}
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        ad.status === 'live'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-raed-sand text-raed-green/80'
                      }`}
                    >
                      {AD_STATUS_LABELS[ad.status]}
                    </span>
                  </p>
                  <p className="text-xs text-raed-green/70">
                    {ad.advertiserName ?? 'رائد'} · {ad.clickCount} نقرة
                    {ad.linkUrl ? ` · ${ad.linkUrl}` : ' · بلا رابط'}
                  </p>
                  <p className="text-xs text-raed-green/70">
                    {ad.placements.map((p) => PLACEMENT_LABELS.get(p) ?? p).join('، ')}
                  </p>
                  <p className="text-xs text-raed-green/60">
                    {ad.startsAt ? `من ${formatCairoDateTime(ad.startsAt)}` : 'يبدأ فورًا'} ·{' '}
                    {ad.endsAt ? `إلى ${formatCairoDateTime(ad.endsAt)}` : 'بلا نهاية'}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <AdminActionForm
                      action={setAdActiveAction}
                      hidden={{ id: ad.id, active: ad.isActive ? 'false' : 'true' }}
                      label={ad.isActive ? 'إيقاف' : 'تفعيل'}
                      tone={ad.isActive ? 'neutral' : 'primary'}
                    />
                    <AdminActionForm
                      action={deleteAdAction}
                      hidden={{ id: ad.id }}
                      label="حذف"
                      tone="neutral"
                      confirmMessage="حذف الإعلان نهائيًا؟"
                    />
                  </div>
                </div>
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-semibold text-raed-orange">
                  تعديل
                </summary>
                <div className="mt-4">
                  <AdForm
                    action={saveAdAction}
                    initial={{
                      id: ad.id,
                      title: ad.title,
                      advertiserName: ad.advertiserName ?? '',
                      imageUrl: ad.imageUrl,
                      imageUrlMobile: ad.imageUrlMobile ?? '',
                      linkUrl: ad.linkUrl ?? '',
                      placements: ad.placements,
                      startsAt: isoToCairoLocal(ad.startsAt),
                      endsAt: isoToCairoLocal(ad.endsAt),
                    }}
                  />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

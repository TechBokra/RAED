import type { Metadata } from 'next';
import Image from 'next/image';

import { deleteAdAction, saveAdAction, setAdActiveAction } from '@/actions/admin/ads';
import { AdForm, EMPTY_AD } from '@/components/admin/AdForm';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getAdminAds, getAdStats } from '@/data/site/ads';
import { getSiteSections } from '@/data/site/site-sections';
import { AD_PLACEMENTS, AD_STATUS_LABELS, placementPageLabel } from '@/lib/ads/placements';
import { type AdTotals, clickRate, NO_STATS } from '@/lib/ads/stats';
import { requirePermission } from '@/lib/auth/session';
import { isoToCairoLocal } from '@/lib/cairo-time';
import { formatCairoDateTime } from '@/lib/format';
import { transformedImageUrl } from '@/lib/integrations/cloudinary-url';

export const metadata: Metadata = { title: 'الإعلانات | إدارة رائد' };

const PLACEMENT_LABELS = new Map(AD_PLACEMENTS.map((p) => [p.key, p.label]));

export default async function AdminAdsPage() {
  await requirePermission('canManageContent');
  const now = new Date();
  const [ads, sections, stats] = await Promise.all([
    getAdminAds(now),
    getSiteSections(),
    getAdStats(now),
  ]);
  if (!ads) return <LoadError what="الإعلانات" />;
  const total = stats?.get('*') ?? NO_STATS;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">الإعلانات</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          بطاقات تظهر بين أقسام الصفحات العامة (لا في أول الصفحة ولا آخرها، ولا في حسابات الطلاب أو
          المدربين أو غرف الجلسات)، وعليها علامة «إعلان» دائمًا. يُنشأ الإعلان موقوفًا، وتفعّله أنت
          حين تريد.
        </p>
        {!sections['ads.enabled'] ? (
          <p
            role="status"
            className="mt-3 rounded-xl bg-raed-orange/10 px-4 py-3 text-sm font-semibold text-raed-orange-deep"
          >
            مفتاح الإعلانات العام مغلق حاليًا: لا يظهر أي إعلان للزوار مهما كانت حالته. افتحه من
            «إدارة الموقع».
          </p>
        ) : null}
      </div>

      <section aria-label="ملخص الأداء" className={cardClass}>
        <h2 className="font-bold">الأداء — آخر 30 يومًا</h2>
        {stats === null ? (
          <LoadError what="إحصاءات الإعلانات" />
        ) : (
          <>
            <StatTiles totals={total} />
            <p className="mt-3 text-xs text-raed-green/70">
              الظهور يُعدّ عند وصول الإعلان إلى نصف الشاشة مرة لكل زيارة، والنقرة تُعدّ على الخادم
              وتُنسب إلى الصفحة التي جاءت منها. «أخرى» نقرات من رابط قديم أو بلا صفحة معروفة.
            </p>
          </>
        )}
      </section>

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
                    {ad.advertiserName ?? 'رائد'}
                    {ad.linkUrl ? ` · ${ad.linkUrl}` : ' · بلا رابط'}
                  </p>
                  <AdPerformance
                    totals={stats?.get(ad.id) ?? NO_STATS}
                    lifetimeClicks={ad.clickCount}
                  />
                  <p className="text-xs text-raed-green/70">
                    {ad.placements.map((p) => PLACEMENT_LABELS.get(p) ?? p).join('، ')}
                  </p>
                  <p className="text-xs text-raed-green/70">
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
                <summary className="cursor-pointer text-sm font-semibold text-raed-orange-deep">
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

function rateText(impressions: number, clicks: number): string {
  const rate = clickRate(impressions, clicks);
  return rate === null ? '—' : `${rate.toLocaleString('ar-EG')}٪`;
}

function StatTiles({ totals }: { totals: AdTotals }) {
  const tiles = [
    { label: 'مرات الظهور', value: totals.impressions },
    { label: 'النقرات', value: totals.clicks },
  ];
  return (
    <dl className="mt-3 grid grid-cols-3 gap-3 text-center">
      {tiles.map((t) => (
        <div key={t.label} className="rounded-xl bg-raed-sand/60 px-3 py-3">
          <dd className="text-xl font-extrabold">{t.value.toLocaleString('ar-EG')}</dd>
          <dt className="text-xs text-raed-green/70">{t.label}</dt>
        </div>
      ))}
      <div className="rounded-xl bg-raed-sand/60 px-3 py-3">
        <dd className="text-xl font-extrabold">{rateText(totals.impressions, totals.clicks)}</dd>
        <dt className="text-xs text-raed-green/70">نسبة النقر</dt>
      </div>
    </dl>
  );
}

/** أداء إعلان واحد: السطر الموجز + جدول مفصَّل حسب الصفحة. */
function AdPerformance({ totals, lifetimeClicks }: { totals: AdTotals; lifetimeClicks: number }) {
  return (
    <div className="pt-1 text-xs text-raed-green/80">
      <p>
        <span className="font-semibold">{totals.impressions.toLocaleString('ar-EG')}</span> ظهور ·{' '}
        <span className="font-semibold">{totals.clicks.toLocaleString('ar-EG')}</span> نقرة · نسبة
        النقر {rateText(totals.impressions, totals.clicks)} (آخر 30 يومًا) · آخر 7 أيام:{' '}
        {totals.last7.impressions.toLocaleString('ar-EG')} ظهور،{' '}
        {totals.last7.clicks.toLocaleString('ar-EG')} نقرة · إجمالي النقرات منذ الإنشاء{' '}
        {lifetimeClicks.toLocaleString('ar-EG')}
      </p>
      {totals.byPlacement.length > 0 ? (
        <details className="mt-1">
          <summary className="cursor-pointer font-semibold text-raed-orange-deep">
            التفاصيل حسب الصفحة
          </summary>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full min-w-[20rem] max-w-md text-start">
              <thead>
                <tr className="text-raed-green/70">
                  <th className="py-1 text-start font-semibold">الصفحة</th>
                  <th className="py-1 text-start font-semibold">الظهور</th>
                  <th className="py-1 text-start font-semibold">النقرات</th>
                  <th className="py-1 text-start font-semibold">النسبة</th>
                </tr>
              </thead>
              <tbody>
                {totals.byPlacement.map((p) => (
                  <tr key={p.placement} className="border-t border-raed-green/10">
                    <td className="py-1">{placementPageLabel(p.placement) ?? 'أخرى'}</td>
                    <td className="py-1">{p.impressions.toLocaleString('ar-EG')}</td>
                    <td className="py-1">{p.clicks.toLocaleString('ar-EG')}</td>
                    <td className="py-1">{rateText(p.impressions, p.clicks)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : (
        <p className="mt-1 text-raed-green/70">لا أرقام بعد: تظهر بعد أول زيارة ترى الإعلان.</p>
      )}
    </div>
  );
}

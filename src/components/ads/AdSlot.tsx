import { AdSlider } from '@/components/ads/AdSlider';
import { getAdsForPlacement } from '@/data/site/ads';
import { type AdPageId, placementKey } from '@/lib/ads/placements';

/**
 * خانة إعلان بين أقسام صفحة تسويقية. الشاشات الرئيسية هي الأساس، فالإعلان بطاقة مضغوطة ثانوية
 * (عرض محدود ومسافات صغيرة) لا شريطًا عريضًا في أول الصفحة أو آخرها.
 * بلا إعلان شغّال (أو مفتاح الإعلانات مغلق) لا ترسم شيئًا ولا مسافة، فلا يرى الزائر فراغًا يظنه عطلًا.
 * الاستعلام على الخادم، والسلايدر (الحركة وإشارة الظهور) فقط يصل للمتصفح.
 */
export async function AdSlot({ page }: { page: AdPageId }) {
  const placement = placementKey(page);
  const ads = await getAdsForPlacement(placement);
  if (ads.length === 0) return null;
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <AdSlider ads={ads} placement={placement} />
    </div>
  );
}

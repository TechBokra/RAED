import { AdSlider } from '@/components/ads/AdSlider';
import { getAdsForPlacement } from '@/data/ads';
import { type AdPageId, type AdPosition, placementKey } from '@/lib/ads/placements';

/**
 * خانة إعلان في صفحة تسويقية. بلا إعلان شغّال (أو مفتاح الإعلانات مغلق) لا ترسم شيئًا ولا مسافة،
 * فلا يرى الزائر فراغًا يظنه عطلًا. الاستعلام على الخادم، والسلايدر (الحركة) فقط يصل للمتصفح.
 */
export async function AdSlot({ page, position }: { page: AdPageId; position: AdPosition }) {
  const placement = placementKey(page, position);
  const ads = await getAdsForPlacement(placement);
  if (ads.length === 0) return null;
  return (
    <div
      className={`mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 ${position === 'top' ? 'mt-6' : 'mb-10'}`}
    >
      <AdSlider ads={ads} placement={placement} />
    </div>
  );
}

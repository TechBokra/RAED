import { registerAdView } from '@/data/site/ads';
import { isSectionEnabled } from '@/data/site/site-sections';
import { allowRequest, clientKey } from '@/lib/rate-limit';

/**
 * ظهور إعلان: إشارة خفيفة من المتصفح عند وصول الإعلان إلى الشاشة (مرة لكل إعلان وخانة في الزيارة).
 * الأمان: الجسم صغير ومحدود الشكل، والقاعدة هي من تقرر القبول (إعلان شغّال + خانة من خاناته)، فلا يخلق الزائر صفوفًا.
 * يرد دائمًا 204 كي لا يتحول الفشل إلى ضجيج في المتصفح.
 */
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f-]{36}$/i;
const SLOT = /^[a-z-]{1,40}:mid$/;
const MAX_BODY = 300;
/** حدّ كريم لزائر حقيقي (عدة إعلانات في الصفحة) يكبح الإغراق فقط. */
const LIMIT = 60;
const WINDOW_MS = 60_000;

export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  if (!allowRequest(`ad-view:${clientKey(request)}`, LIMIT, WINDOW_MS)) return done;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return done;
    const body: unknown = JSON.parse(text);
    if (typeof body !== 'object' || body === null) return done;
    const { id, p } = body as { id?: unknown; p?: unknown };
    if (typeof id !== 'string' || typeof p !== 'string') return done;
    if (!UUID.test(id) || !SLOT.test(p)) return done;
    if (!(await isSectionEnabled('ads.enabled'))) return done;
    await registerAdView(id, p);
  } catch {
    // جسم غير صالح أو تعذّر العدّ: لا شيء يُكشف ولا شيء يُعاد.
  }
  return done;
}

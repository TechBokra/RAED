'use server';

import { revalidatePath } from 'next/cache';

import { requirePermission } from '@/lib/auth/session';
import { getCloudinaryConfig, isOurCloudinaryImage } from '@/lib/cloudinary';
import { dbUserMessage } from '@/lib/db-errors';
import { formString } from '@/lib/forms';
import { invalidatePublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE, UNEXPECTED_ERROR } from '@/lib/result';
import {
  getImageSlot,
  parseSiteImages,
  SITE_IMAGES_KEY,
  type SiteImageKey,
  withSiteImage,
} from '@/lib/site/image-slots';
import { createServerSupabase } from '@/lib/supabase/server';

const PUBLIC_PAGES = [
  '/',
  '/about',
  '/pillars',
  '/how-it-works',
  '/pricing',
  '/workshops',
  '/faq',
  '/admin/images',
] as const;

/** يحفظ (أو يزيل) صورة مساحة واحدة. الرابط لا يُقبل إلا إن كان من سحابتنا ومجلداتنا المسموحة. */
export async function saveSiteImageAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const slot = getImageSlot(formString(formData, 'slot'));
  if (!slot) return fail('مساحة الصورة غير معروفة.');
  const key = slot.key as SiteImageKey;
  const remove = formString(formData, 'intent') === 'remove';

  let image: { url: string; alt: string } | null = null;
  if (!remove) {
    const url = formString(formData, 'url').trim();
    const alt = formString(formData, 'alt').trim();
    const config = getCloudinaryConfig();
    if (!config) return fail('رفع الصور غير مهيأ بعد (إعدادات Cloudinary ناقصة).');
    if (!isOurCloudinaryImage(url, config.cloudName, ['raed/site'])) {
      return fail('الرابط ليس صورة مرفوعة من هنا. ارفع الصورة من الزر ثم احفظ.', 'url');
    }
    if (alt.length < 3 || alt.length > 200) {
      return fail('اكتب وصفًا قصيرًا للصورة (3 إلى 200 حرف) لقارئات الشاشة.', 'alt');
    }
    image = { url, alt };
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { data: rows, error: readError } = await supabase
    .from('site_settings')
    .select('key, value')
    .eq('key', SITE_IMAGES_KEY);
  if (readError) {
    console.error('saveSiteImage read failed', { code: readError.code });
    return fail(UNEXPECTED_ERROR);
  }
  const next = withSiteImage(parseSiteImages(rows), key, image);
  const { error } = await supabase.rpc('admin_set_content_setting', {
    p_key: SITE_IMAGES_KEY,
    p_value: next,
  });
  if (error) {
    console.error('saveSiteImage failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  invalidatePublic(PUBLIC_TAGS.siteImages);
  for (const path of PUBLIC_PAGES) revalidatePath(path);
  return ok({ message: remove ? 'أُزيلت الصورة.' : 'حُفظت الصورة وهي ظاهرة للزوار الآن.' });
}

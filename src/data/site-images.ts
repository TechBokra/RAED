import 'server-only';

import { cache } from 'react';

import { parseSiteImages, SITE_IMAGES_KEY, type SiteImages } from '@/lib/site/image-slots';
import { createServerSupabase } from '@/lib/supabase/server';

/** صور الموقع العام من `site_settings`. عند التعذّر: لا صور (تعرض الصفحات لوحة الهوية، لا تنكسر). */
export const getSiteImages = cache(async (): Promise<SiteImages> => {
  const supabase = await createServerSupabase();
  if (!supabase) return {};
  const { data, error } = await supabase
    .from('site_settings')
    .select('key, value')
    .eq('key', SITE_IMAGES_KEY);
  if (error) {
    console.error('getSiteImages failed', { code: error.code });
    return {};
  }
  return parseSiteImages(data);
});

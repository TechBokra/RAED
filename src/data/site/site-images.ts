import 'server-only';

import { cache } from 'react';

import { cachedPublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { parseSiteImages, SITE_IMAGES_KEY, type SiteImages } from '@/lib/site/image-slots';
import { createPublicSupabase } from '@/lib/supabase/public';

const load = cachedPublic<SiteImages>(
  ['site-images'],
  PUBLIC_TAGS.siteImages,
  async () => {
    const supabase = createPublicSupabase();
    if (!supabase) throw new Error('supabase env missing');
    const { data, error } = await supabase
      .from('site_settings')
      .select('key, value')
      .eq('key', SITE_IMAGES_KEY);
    if (error) throw new Error(`site_settings: ${error.code}`);
    return parseSiteImages(data);
  },
  {},
);

/** صور الموقع العام (مخزَّنة مؤقتًا ومشتركة بين الزوار). عند التعذّر: لا صور فتعرض الصفحات لوحة الهوية. */
export const getSiteImages = cache(load);

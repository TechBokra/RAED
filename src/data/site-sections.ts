import 'server-only';

import { cache } from 'react';

import { cachedPublic, PUBLIC_TAGS } from '@/lib/public-cache';
import {
  defaultSiteSections,
  parseSiteSections,
  SITE_SECTIONS_KEY,
  type SiteSectionKey,
  type SiteSections,
} from '@/lib/site/sections';
import { createPublicSupabase } from '@/lib/supabase/public';

const load = cachedPublic<SiteSections>(
  ['site-sections'],
  PUBLIC_TAGS.siteSections,
  async () => {
    const supabase = createPublicSupabase();
    if (!supabase) throw new Error('supabase env missing');
    const { data, error } = await supabase
      .from('site_settings')
      .select('key, value')
      .eq('key', SITE_SECTIONS_KEY);
    if (error) throw new Error(`site_settings: ${error.code}`);
    return parseSiteSections(data);
  },
  defaultSiteSections(),
);

/** مفاتيح أقسام الموقع (مخزَّنة مؤقتًا). عند التعذّر: الافتراضي. */
export const getSiteSections = cache(load);

export async function isSectionEnabled(key: SiteSectionKey): Promise<boolean> {
  return (await getSiteSections())[key];
}

import 'server-only';

import { cache } from 'react';

import {
  defaultSiteSections,
  parseSiteSections,
  SITE_SECTIONS_KEY,
  type SiteSectionKey,
  type SiteSections,
} from '@/lib/site/sections';
import { createServerSupabase } from '@/lib/supabase/server';

/** مفاتيح أقسام الموقع. عند التعذّر: الافتراضي (لا تنكسر الصفحات). */
export const getSiteSections = cache(async (): Promise<SiteSections> => {
  const supabase = await createServerSupabase();
  if (!supabase) return defaultSiteSections();
  const { data, error } = await supabase
    .from('site_settings')
    .select('key, value')
    .eq('key', SITE_SECTIONS_KEY);
  if (error) {
    console.error('getSiteSections failed', { code: error.code });
    return defaultSiteSections();
  }
  return parseSiteSections(data);
});

export async function isSectionEnabled(key: SiteSectionKey): Promise<boolean> {
  return (await getSiteSections())[key];
}

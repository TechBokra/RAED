import 'server-only';

import {
  type FeatureFlags,
  type FeatureKey,
  FEATURES_KEY,
  parseFeatureFlags,
} from '@/lib/settings/features';
import { createServerSupabase } from '@/lib/supabase/server';

/** مفاتيح الإطلاق من `site_settings`. عند تعذّر القراءة: الافتراضي المسجَّل (لا تنكسر الصفحات). */
export async function getFeatureFlags(): Promise<FeatureFlags> {
  const supabase = await createServerSupabase();
  if (!supabase) return parseFeatureFlags([]);
  const { data, error } = await supabase
    .from('site_settings')
    .select('key, value')
    .eq('key', FEATURES_KEY);
  if (error) {
    console.error('getFeatureFlags failed', { code: error.code });
    return parseFeatureFlags([]);
  }
  return parseFeatureFlags(data);
}

export async function isFeatureEnabled(key: FeatureKey): Promise<boolean> {
  return (await getFeatureFlags())[key];
}

import 'server-only';

import { log } from '@/lib/log';
import {
  CONTACT_KEY,
  parsePlatformSettings,
  type PlatformSettings,
  POLICY_KEY,
} from '@/lib/settings/platform';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * إعدادات المنصة (واتساب + قيم السياسات) من `site_settings` العامة.
 * لا ترجع null: عند تعذّر القراءة تُستعمل القيم الافتراضية المثالية، فتبقى الصفحات القانونية سليمة.
 */
export async function getPlatformSettings(): Promise<PlatformSettings> {
  const supabase = await createServerSupabase();
  if (!supabase) return parsePlatformSettings([]);
  const { data, error } = await supabase
    .from('site_settings')
    .select('key, value')
    .in('key', [CONTACT_KEY, POLICY_KEY]);
  if (error) {
    log.error('getPlatformSettings failed', { code: error.code });
    return parsePlatformSettings([]);
  }
  return parsePlatformSettings(data);
}

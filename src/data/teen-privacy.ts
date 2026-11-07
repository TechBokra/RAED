import 'server-only';

import { ageInYears } from '@/lib/age';
import { cairoToday } from '@/lib/cairo-time';
import { log } from '@/lib/log';
import {
  parseTeenPrivacyConfig,
  TEEN_PRIVACY_KEY,
  type TeenPrivacyConfig,
} from '@/lib/privacy/teen-policy';
import { createServerSupabase } from '@/lib/supabase/server';

/** سياسة سرية المراهق (الإعداد عام القراءة). عند تعذّر القراءة: الافتراضي المفعّل. */
export async function getTeenPrivacyConfig(): Promise<TeenPrivacyConfig> {
  const supabase = await createServerSupabase();
  if (!supabase) return parseTeenPrivacyConfig(null);
  const { data, error } = await supabase
    .from('site_settings')
    .select('value')
    .eq('key', TEEN_PRIVACY_KEY)
    .maybeSingle();
  if (error) {
    log.error('getTeenPrivacyConfig failed', { code: error.code });
    return parseTeenPrivacyConfig(null);
  }
  return parseTeenPrivacyConfig(data?.value);
}

/** عمر الطفل بالسنوات (RLS تقصر القراءة على أطرافه). null إن تعذّر. */
export async function getChildAge(childId: string): Promise<number | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('child_profiles')
    .select('birth_date')
    .eq('id', childId)
    .maybeSingle();
  if (error || !data) return null;
  return ageInYears(data.birth_date, cairoToday());
}

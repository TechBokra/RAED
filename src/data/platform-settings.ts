import 'server-only';

import { cache } from 'react';

import { cachedPublic, PUBLIC_TAGS } from '@/lib/public-cache';
import {
  CONTACT_KEY,
  parsePlatformSettings,
  type PlatformSettings,
  POLICY_KEY,
} from '@/lib/settings/platform';
import { createPublicSupabase } from '@/lib/supabase/public';

/**
 * إعدادات المنصة (واتساب + قيم السياسات) من `site_settings` العامة (`is_public`).
 * لا ترجع null: عند تعذّر القراءة تُستعمل القيم الافتراضية المثالية، فتبقى الصفحات القانونية سليمة.
 * مخزَّنة مؤقتًا بوسم `settings` (تتجدد كل خمس دقائق وفورًا عند حفظ الإدارة)، فالصفحات القانونية ساكنة
 * ولا تنفّذ استعلامًا لكل زيارة. الفشل لا يُخزَّن (راجع `cachedPublic`).
 */
const load = cachedPublic<PlatformSettings>(
  ['platform-settings'],
  PUBLIC_TAGS.settings,
  async () => {
    const supabase = createPublicSupabase();
    if (!supabase) throw new Error('supabase env missing');
    const { data, error } = await supabase
      .from('site_settings')
      .select('key, value')
      .in('key', [CONTACT_KEY, POLICY_KEY]);
    if (error) throw new Error(`site_settings: ${error.code}`);
    return parsePlatformSettings(data);
  },
  parsePlatformSettings([]),
);

export const getPlatformSettings = cache(load);

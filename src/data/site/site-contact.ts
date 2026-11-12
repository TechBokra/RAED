import 'server-only';

import { cache } from 'react';

import { cachedPublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { CONTACT_KEY, parsePlatformSettings } from '@/lib/settings/platform';
import { createPublicSupabase } from '@/lib/supabase/public';

const load = cachedPublic<string | null>(
  ['site-contact'],
  PUBLIC_TAGS.contact,
  async () => {
    const supabase = createPublicSupabase();
    if (!supabase) throw new Error('supabase env missing');
    const { data, error } = await supabase
      .from('site_settings')
      .select('key, value')
      .eq('key', CONTACT_KEY);
    if (error) throw new Error(`site_settings: ${error.code}`);
    return parsePlatformSettings(data).whatsapp;
  },
  null,
);

/** رقم واتساب المنصة للتذييل العام (مخزَّن مؤقتًا، يُبطَل عند حفظ الإعدادات). null إن لم يُضبط. */
export const getPublicWhatsapp = cache(load);

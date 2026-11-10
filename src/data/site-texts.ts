import 'server-only';

import { cache } from 'react';

import { cachedPublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { makeTexts, type Overrides, type Texts } from '@/lib/site-texts/resolve';
import { createPublicSupabase } from '@/lib/supabase/public';

type Row = { key: string; value: string };

const load = cachedPublic<Row[]>(
  ['site-texts'],
  PUBLIC_TAGS.siteTexts,
  async () => {
    const supabase = createPublicSupabase();
    if (!supabase) throw new Error('supabase env missing');
    const { data, error } = await supabase
      .from('site_texts')
      .select('key, value')
      .eq('is_active', true);
    if (error) throw new Error(`site_texts: ${error.code}`);
    return data;
  },
  [],
);

const overrides = cache(
  async (): Promise<Overrides> => new Map((await load()).map((r) => [r.key, r.value])),
);

/** النصوص المنشورة المعدَّلة (مفتاح ← نص). عند تعذّر القراءة: فارغة فتظهر النصوص الافتراضية. */
export const getSiteTextOverrides = overrides;

/** دالة نص لمواضع الصفحات التسويقية: المعدَّل المنشور وإلا الافتراضي. */
export async function getSiteTexts(): Promise<Texts> {
  return makeTexts(await overrides());
}

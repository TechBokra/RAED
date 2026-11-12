import 'server-only';

import { draftMode } from 'next/headers';
import { cache } from 'react';

import { log } from '@/lib/log';
import { cachedPublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { makeTexts, type Overrides, type Texts } from '@/lib/site-texts/resolve';
import { createPublicSupabase } from '@/lib/supabase/public';
import { createServerSupabase } from '@/lib/supabase/server';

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

/**
 * أثناء المعاينة (وضع المسودة لمن فتحه من لوحة الإدارة) تُقرأ كل النصوص المعدَّلة بجلسة المستخدم نفسه:
 * القاعدة (RLS) لا تُظهر غير المنشور إلا لمن يملك صلاحية المحتوى، فمن حمل الكعكة بلا صلاحية يرى المنشور وحده.
 * خارج المعاينة لا نلمس الجلسة، فتبقى الصفحات العامة ساكنة.
 */
async function previewRows(): Promise<Row[] | null> {
  try {
    if (!(await draftMode()).isEnabled) return null;
  } catch {
    return null;
  }
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.from('site_texts').select('key, value');
  if (error) {
    log.error('site_texts preview read failed', { code: error.code });
    return null;
  }
  return data;
}

const overrides = cache(
  async (): Promise<Overrides> =>
    new Map(((await previewRows()) ?? (await load())).map((r) => [r.key, r.value])),
);

/** النصوص المنشورة المعدَّلة (مفتاح ← نص). عند تعذّر القراءة: فارغة فتظهر النصوص الافتراضية. */
export const getSiteTextOverrides = overrides;

/** دالة نص لمواضع الصفحات التسويقية: المعدَّل المنشور وإلا الافتراضي. */
export async function getSiteTexts(): Promise<Texts> {
  return makeTexts(await overrides());
}

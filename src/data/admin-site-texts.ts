import 'server-only';

import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

export type SiteTextState = { value: string; isActive: boolean; updatedAt: string };

/** كل النصوص المعدَّلة (منشورة وغير منشورة) بمفتاحها. null عند الفشل. */
export async function getSiteTextStates(): Promise<Map<string, SiteTextState> | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('site_texts')
    .select('key, value, is_active, updated_at');
  if (error) {
    log.error('getSiteTextStates failed', { code: error.code });
    return null;
  }
  return new Map(
    data.map((r) => [r.key, { value: r.value, isActive: r.is_active, updatedAt: r.updated_at }]),
  );
}

export type SiteTextVersion = { id: number; value: string; isActive: boolean; changedAt: string };

/** نسخ كل مواضع صفحة واحدة دفعة واحدة (لسجل كل موضع بلا استعلام لكل واحد). */
export async function getSiteTextVersionsFor(
  keys: readonly string[],
  perKey = 5,
): Promise<Map<string, SiteTextVersion[]> | null> {
  if (keys.length === 0) return new Map();
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('site_text_versions')
    .select('id, key, value, is_active, changed_at')
    .in('key', [...keys])
    .order('changed_at', { ascending: false })
    .order('id', { ascending: false })
    // سقف عام بهامش: موضع كثير التعديل لا يستهلك حصة غيره (القص لكل موضع يتم بعد القراءة)
    .limit(Math.min(1000, keys.length * perKey * 4));
  if (error) {
    log.error('getSiteTextVersionsFor failed', { code: error.code });
    return null;
  }
  const out = new Map<string, SiteTextVersion[]>();
  for (const v of data) {
    const list = out.get(v.key) ?? [];
    if (list.length < perKey)
      list.push({ id: v.id, value: v.value, isActive: v.is_active, changedAt: v.changed_at });
    out.set(v.key, list);
  }
  return out;
}

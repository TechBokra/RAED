import 'server-only';

import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

export type AdminSeason = {
  id: string;
  name: string;
  startsOn: string;
  endsOn: string;
  message: string | null;
  isActive: boolean;
};

/** كل المواسم (الأحدث بداية أولًا) لإدارة المحتوى. null عند الفشل. */
export async function getAdminSeasons(): Promise<AdminSeason[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('seasons')
    .select('id, name, starts_on, ends_on, message, is_active')
    .order('starts_on', { ascending: false });
  if (error) {
    log.error('getAdminSeasons failed', { code: error.code });
    return null;
  }
  return data.map((s) => ({
    id: s.id,
    name: s.name,
    startsOn: s.starts_on,
    endsOn: s.ends_on,
    message: s.message,
    isActive: s.is_active,
  }));
}

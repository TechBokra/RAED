import 'server-only';

import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

export type AdminBadge = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  rule: unknown;
  isActive: boolean;
  /** عدد الأطفال الذين نالوا الشارة. */
  earned: number;
};

/** الشارات كلها (النشطة والموقوفة) مع عدد من نالها، لإدارة المحتوى. null عند الفشل. */
export async function getAdminBadges(): Promise<AdminBadge[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('badges')
    .select('id, code, name, description, rule, is_active, created_at, child_badges(count)')
    .order('created_at', { ascending: true });
  if (error) {
    log.error('getAdminBadges failed', { code: error.code });
    return null;
  }
  return data.map((b) => ({
    id: b.id,
    code: b.code,
    name: b.name,
    description: b.description,
    rule: b.rule,
    isActive: b.is_active,
    earned: b.child_badges[0]?.count ?? 0,
  }));
}

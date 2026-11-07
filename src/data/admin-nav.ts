import 'server-only';

import { cache } from 'react';

import { type AdminBadgeKey, type AdminNavGroup, visibleNavGroups } from '@/lib/admin/nav';
import { ADMIN_PERMISSIONS } from '@/lib/auth/roles';
import { hasPermission } from '@/lib/auth/session';
import { createServerSupabase } from '@/lib/supabase/server';

export type AdminBadge = { count: number; urgent: boolean };
export type AdminBadges = Partial<Record<AdminBadgeKey, AdminBadge>>;

/**
 * عدّادات «يحتاج متابعة» للقائمة والنظرة العامة. لا يحسب إلا ما يراه الإداري (`wanted`).
 * أي فشل في عدّاد = لا عدّاد له (لا نعرض صفرًا كاذبًا يُطمئن على شيء لم يُفحص).
 */
async function getAdminNavBadges(wanted: ReadonlySet<AdminBadgeKey>): Promise<AdminBadges> {
  const supabase = await createServerSupabase();
  if (!supabase) return {};
  const head = { count: 'exact', head: true } as const;

  const jobs: Array<Promise<[AdminBadgeKey, AdminBadge | null]>> = [];
  const add = (
    key: AdminBadgeKey,
    count: PromiseLike<{ count: number | null; error: unknown }>,
    urgent?: PromiseLike<{ count: number | null; error: unknown }>,
  ) => {
    if (!wanted.has(key)) return;
    jobs.push(
      Promise.all([count, urgent ?? Promise.resolve({ count: 0, error: null })]).then(([c, u]) => [
        key,
        c.error || u.error ? null : { count: c.count ?? 0, urgent: (u.count ?? 0) > 0 },
      ]),
    );
  };

  add(
    'incidents',
    supabase.from('session_incidents').select('id', head).neq('status', 'resolved'),
    supabase
      .from('session_incidents')
      .select('id', head)
      .neq('status', 'resolved')
      .eq('severity', 'urgent'),
  );
  add(
    'payments',
    supabase.from('enrollments').select('id', head).eq('status', 'awaiting_verification'),
  );
  add(
    'changes',
    supabase.from('session_change_requests').select('id', head).eq('status', 'pending'),
  );
  add('joinRequests', supabase.from('join_requests').select('id', head).eq('status', 'new'));
  add('dataRequests', supabase.from('data_requests').select('id', head).eq('status', 'open'));

  const out: AdminBadges = {};
  for (const [key, badge] of await Promise.all(jobs)) {
    if (badge) out[key] = badge;
  }
  return out;
}

export type AdminNavContext = { groups: readonly AdminNavGroup[]; badges: AdminBadges };

/**
 * ما يراه الإداري الحالي: مجموعات القائمة بحسب صلاحياته + عدّادات ما يحتاج متابعة.
 * العرض فقط؛ كل صفحة تفرض صلاحيتها بنفسها. `cache` يشارك النتيجة بين القائمة والنظرة العامة في الطلب نفسه.
 * لو فشلت كل فحوص الصلاحية معًا (عطل مؤقت) نعرض الكل بدل قائمة فارغة مضلِّلة.
 */
export const getAdminNavContext = cache(async (): Promise<AdminNavContext> => {
  const granted = await Promise.all(ADMIN_PERMISSIONS.map((p) => hasPermission(p)));
  const allowed = new Set(ADMIN_PERMISSIONS.filter((_, i) => granted[i]));
  const groups = visibleNavGroups((p) => allowed.size === 0 || allowed.has(p));
  const wanted = new Set<AdminBadgeKey>(
    groups.flatMap((g) => g.items.flatMap((i) => (i.badge ? [i.badge] : []))),
  );
  return { groups, badges: await getAdminNavBadges(wanted) };
});

import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';

export type ActivityRow = {
  id: string;
  at: string;
  actorName: string;
  entity: string;
  entityId: string | null;
  changes: Array<{ field: string; from: string; to: string }>;
};

function show(v: unknown): string {
  if (v === null || v === undefined) return '—';
  return typeof v === 'string' ? v : JSON.stringify(v);
}

/** آخر قرارات الإدارة من سجل التدقيق (يتطلب صلاحية canViewReports في القاعدة). */
export async function getRecentActivity(limit = 50): Promise<ActivityRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data: logs, error } = await supabase
    .from('audit_logs')
    .select('id, created_at, actor_id, entity, entity_id, details')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return null;

  const actorIds = [...new Set(logs.map((l) => l.actor_id).filter((v): v is string => v !== null))];
  const names = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: actors } = await supabase
      .from('user_profiles')
      .select('id, full_name')
      .in('id', actorIds);
    actors?.forEach((a) => names.set(a.id, a.full_name));
  }

  return logs.map((l) => {
    const details = l.details as {
      changes?: Record<string, { from?: unknown; to?: unknown }>;
    } | null;
    const changes = Object.entries(details?.changes ?? {}).map(([field, c]) => ({
      field,
      from: show(c?.from),
      to: show(c?.to),
    }));
    return {
      id: l.id,
      at: l.created_at,
      actorName: l.actor_id ? (names.get(l.actor_id) ?? 'غير معروف') : 'النظام',
      entity: l.entity,
      entityId: l.entity_id,
      changes,
    };
  });
}

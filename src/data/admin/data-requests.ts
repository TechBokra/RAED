import 'server-only';

import { log } from '@/lib/log';
import type { DataRequestKind, DataRequestStatus } from '@/lib/privacy/schemas';
import { createServerSupabase } from '@/lib/supabase/server';

export type AdminDataRequest = {
  id: string;
  kind: DataRequestKind;
  status: DataRequestStatus;
  requesterName: string;
  requesterPhone: string | null;
  childName: string | null;
  note: string | null;
  reviewNote: string | null;
  createdAt: string;
  handledAt: string | null;
};

/** طلبات البيانات (المفتوحة أولًا). RLS تقصرها على من يملك canManageUsers. null = تعذّر التحميل. */
export async function getDataRequests(): Promise<AdminDataRequest[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('data_requests')
    .select(
      'id, kind, status, note, review_note, created_at, handled_at, requester:user_profiles!data_requests_requester_id_fkey(full_name, phone), child_profiles(full_name)',
    )
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) {
    log.error('getDataRequests failed', { code: error.code });
    return null;
  }
  const rows = data.map((r) => ({
    id: r.id,
    kind: r.kind as DataRequestKind,
    status: r.status as DataRequestStatus,
    requesterName: r.requester?.full_name ?? '—',
    requesterPhone: r.requester?.phone ?? null,
    childName: r.child_profiles?.full_name ?? null,
    note: r.note,
    reviewNote: r.review_note,
    createdAt: r.created_at,
    handledAt: r.handled_at,
  }));
  const rank = (s: DataRequestStatus) => (s === 'open' ? 0 : s === 'in_review' ? 1 : 2);
  return rows.sort((a, b) => rank(a.status) - rank(b.status));
}

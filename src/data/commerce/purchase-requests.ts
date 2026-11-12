import 'server-only';

import { log } from '@/lib/log';
import type { RequestKind, RequestStatus } from '@/lib/requests/schemas';
import { createServerSupabase } from '@/lib/supabase/server';

export type StudentRequest = {
  id: string;
  kind: RequestKind;
  targetName: string;
  sessionsCount: number | null;
  startsAt: string | null;
  status: RequestStatus;
  note: string | null;
  decisionNote: string | null;
  createdAt: string;
};

export type GuardianRequest = StudentRequest & {
  childId: string;
  childName: string;
  planId: string | null;
  sessionId: string | null;
  price: number | null;
  /** أُنشئ بعد الموافقة اشتراك/حجز لهذا الهدف: لا إجراء مطلوب. */
  fulfilled: boolean;
  /** الباقة أو الموعد ما زال متاحًا للاشتراك/الحجز. */
  available: boolean;
};

const kindOf = (k: string): RequestKind => (k === 'workshop' ? 'workshop' : 'plan');
const statusOf = (s: string): RequestStatus =>
  s === 'approved' || s === 'declined' || s === 'cancelled' ? s : 'pending';

/** طلبات الطالب الحالي (القاعدة تقصرها على صاحبها). null = تعذّر التحميل. */
export async function getMyRequests(): Promise<StudentRequest[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('my_purchase_requests');
  if (error) {
    log.error('getMyRequests failed', { code: error.code });
    return null;
  }
  return data.map((r) => ({
    id: r.request_id,
    kind: kindOf(r.kind),
    targetName: r.target_name ?? '—',
    sessionsCount: r.sessions_count,
    startsAt: r.starts_at,
    status: statusOf(r.status),
    note: r.note,
    decisionNote: r.decision_note,
    createdAt: r.created_at,
  }));
}

/** طلبات أبناء ولي الأمر الحالي، المعلّقة أولًا. null = تعذّر التحميل. */
export async function getGuardianRequests(): Promise<GuardianRequest[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('guardian_purchase_requests');
  if (error) {
    log.error('getGuardianRequests failed', { code: error.code });
    return null;
  }
  return data.map((r) => ({
    id: r.request_id,
    kind: kindOf(r.kind),
    targetName: r.target_name ?? '—',
    sessionsCount: r.sessions_count,
    startsAt: r.starts_at,
    status: statusOf(r.status),
    note: r.note,
    decisionNote: r.decision_note,
    createdAt: r.created_at,
    childId: r.child_id,
    childName: r.child_name,
    planId: r.plan_id,
    sessionId: r.session_id,
    price: r.price === null ? null : Number(r.price),
    fulfilled: r.fulfilled,
    available: r.available,
  }));
}

/** عدد الطلبات المعلّقة لشارة القائمة (0 عند الفشل: الشارة تحسين لا مصدر حقيقة). */
export async function getPendingRequestsCount(): Promise<number> {
  const supabase = await createServerSupabase();
  if (!supabase) return 0;
  const { data, error } = await supabase.rpc('pending_purchase_requests_count');
  if (error) {
    log.error('getPendingRequestsCount failed', { code: error.code });
    return 0;
  }
  return data;
}

/** هل لحساب الطالب ولي أمر آخر غير نفسه (المستخدم المستقل ملفه ملفه فلا يطلب من أحد). */
export async function hasSeparateGuardian(profileId: string): Promise<boolean> {
  const supabase = await createServerSupabase();
  if (!supabase) return false;
  const { data } = await supabase
    .from('child_profiles')
    .select('guardian_id')
    .eq('account_profile_id', profileId)
    .is('archived_at', null)
    .maybeSingle();
  return !!data && data.guardian_id !== profileId;
}

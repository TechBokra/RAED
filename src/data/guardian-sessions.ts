import 'server-only';

import { changePolicy } from '@/lib/session-support/policy';
import { createServerSupabase } from '@/lib/supabase/server';
import type { Database } from '@/types/supabase';

type SessionStatus = Database['public']['Enums']['session_status'];

export type GuardianSessionRow = {
  id: string;
  position: number;
  title: string;
  childName: string;
  scheduledAt: string | null;
  status: SessionStatus;
};

export type PendingChange = { id: string; proposedAt: string; reason: string };

export type GuardianSessionDetail = GuardianSessionRow & {
  pendingChange: PendingChange | null;
  /** عدد مرات تغيير الموعد المستهلكة في هذا الاشتراك (الحد مرتان لولي الأمر/الطالب). */
  changesUsed: number;
  canRequestChange: boolean;
  /** سبب تعذّر الطلب لعرضه بدل زر معطّل بلا تفسير. null إن كان متاحًا. */
  changeBlockedReason: string | null;
  canGiveFeedback: boolean;
  feedbackDone: boolean;
  canReport: boolean;
};

type RawSession = {
  id: string;
  position: number;
  status: SessionStatus;
  scheduled_at: string | null;
  enrollments: {
    id: string;
    child_profiles: { full_name: string } | null;
    program_plans: { program_id: string } | null;
  } | null;
};

const SELECT =
  'id, position, status, scheduled_at, enrollments(id, child_profiles(full_name), program_plans(program_id))';

/** عناوين الجلسات من العرض المختصر المعتمد (ولي الأمر لا يقرأ جدول المنهج الكامل). */
async function titlesFor(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabase>>>,
  raws: RawSession[],
): Promise<Map<string, Map<number, string>>> {
  const programIds = new Set(
    raws.flatMap((r) =>
      r.enrollments?.program_plans?.program_id ? [r.enrollments.program_plans.program_id] : [],
    ),
  );
  const cache = new Map<string, Map<number, string>>();
  for (const programId of programIds) {
    const { data } = await supabase.rpc('program_outline', { p_program: programId });
    cache.set(programId, new Map((data ?? []).map((r) => [r.session_position, r.title])));
  }
  return cache;
}

function toRow(r: RawSession, titles: Map<string, Map<number, string>>): GuardianSessionRow {
  const programId = r.enrollments?.program_plans?.program_id;
  return {
    id: r.id,
    position: r.position,
    title:
      (programId ? titles.get(programId)?.get(r.position) : undefined) ?? `الجلسة ${r.position}`,
    childName: r.enrollments?.child_profiles?.full_name ?? '',
    scheduledAt: r.scheduled_at,
    status: r.status,
  };
}

/** كل جلسات الأسرة (RLS تحصرها). القادمة أولًا ثم السابقة. */
export async function getGuardianSessions(): Promise<GuardianSessionRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('sessions')
    .select(SELECT)
    .not('scheduled_at', 'is', null)
    .order('scheduled_at', { ascending: true })
    .limit(300);
  if (error) return null;

  const titles = await titlesFor(supabase, data);
  return data.map((r) => toRow(r, titles));
}

export async function getGuardianSession(id: string): Promise<GuardianSessionDetail | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase.from('sessions').select(SELECT).eq('id', id).maybeSingle();
  if (error || !data) return null;
  const enrollmentId = data.enrollments?.id;
  if (!enrollmentId) return null;

  const titles = await titlesFor(supabase, [data]);
  const row = toRow(data, titles);

  const [pendingRes, usedRes, feedbackRes] = await Promise.all([
    supabase
      .from('session_change_requests')
      .select('id, proposed_at, reason')
      .eq('session_id', id)
      .eq('status', 'pending')
      .maybeSingle(),
    // طلبات الأسرة المعلّقة أو الموافق عليها في كل جلسات هذا الاشتراك.
    supabase
      .from('session_change_requests')
      .select('id, sessions!inner(enrollment_id)', { count: 'exact', head: true })
      .eq('sessions.enrollment_id', enrollmentId)
      .in('requester_role', ['guardian', 'student'])
      .in('status', ['pending', 'approved']),
    supabase
      .from('session_feedback')
      .select('id', { count: 'exact', head: true })
      .eq('session_id', id),
  ]);
  if (pendingRes.error || usedRes.error || feedbackRes.error) return null;

  const changesUsed = usedRes.count ?? 0;
  const pendingChange = pendingRes.data
    ? {
        id: pendingRes.data.id,
        proposedAt: pendingRes.data.proposed_at,
        reason: pendingRes.data.reason,
      }
    : null;
  const feedbackDone = (feedbackRes.count ?? 0) > 0;

  return {
    ...row,
    pendingChange,
    changesUsed,
    ...changePolicy(row, pendingChange !== null, changesUsed),
    feedbackDone,
    canGiveFeedback: row.status === 'completed' && !feedbackDone,
    canReport: row.status !== 'cancelled',
  };
}

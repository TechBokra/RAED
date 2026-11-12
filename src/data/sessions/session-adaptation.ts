import 'server-only';

import { DEFAULT_MAX_PERCENT, type SwapKind, type SwapStatus } from '@/lib/curriculum/adaptation';
import { createServerSupabase } from '@/lib/supabase/server';

const OPEN = new Set(['unscheduled', 'pending', 'scheduled', 'confirmed']);

const isOpen = (s: { status: string; scheduled_at: string | null }, now: number) =>
  OPEN.has(s.status) && (s.scheduled_at === null || new Date(s.scheduled_at).getTime() > now);

export type SwapOption = {
  id: string;
  position: number;
  title: string;
  mainGoal: string;
  kind: SwapKind;
  /** سطر يشرح أثر الاختيار (تبديل مع أي جلسة أو استبدال). */
  hint: string;
  disabled: boolean;
};

export type SwapRequestRow = {
  id: string;
  status: SwapStatus;
  kind: SwapKind;
  reason: string;
  decisionNote: string | null;
  toTitle: string;
  createdAt: string;
};

export type SwapPanel = {
  currentTitle: string;
  canRequest: boolean;
  used: number;
  cap: number;
  options: SwapOption[];
  requests: SwapRequestRow[];
};

const STATUSES = new Set<string>(['pending', 'approved', 'rejected', 'cancelled']);
const KINDS = new Set<string>(['replace', 'reorder']);

/**
 * لوحة التكييف لجلسة المدرب: البدائل المتاحة من المنهج نفسه ومحوره، واستهلاك سقف الخطة، وطلبات هذه الجلسة.
 * القاعدة هي الحَكَم؛ التلميحات هنا للتوجيه فقط (قد لا يرى المدرب جلسات مدرب آخر في الاشتراك).
 */
export async function getSwapPanel(sessionId: string): Promise<SwapPanel | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const now = Date.now();

  const { data: s, error } = await supabase
    .from('sessions')
    .select('id, status, scheduled_at, enrollment_id, program_session_id')
    .eq('id', sessionId)
    .maybeSingle();
  if (error || !s) return null;
  if (!s.program_session_id) {
    return { currentTitle: '', canRequest: false, used: 0, cap: 0, options: [], requests: [] };
  }

  const { data: cur, error: curErr } = await supabase
    .from('program_sessions')
    .select('id, program_id, domain, title')
    .eq('id', s.program_session_id)
    .maybeSingle();
  if (curErr || !cur) return null;

  const [candRes, sibRes, usageRes, reqRes] = await Promise.all([
    supabase
      .from('program_sessions')
      .select('id, position, title, main_goal')
      .eq('program_id', cur.program_id)
      .eq('domain', cur.domain)
      .eq('status', 'approved')
      .neq('id', cur.id)
      .order('position', { ascending: true }),
    supabase
      .from('sessions')
      .select('id, position, status, scheduled_at, program_session_id')
      .eq('enrollment_id', s.enrollment_id),
    supabase.rpc('session_adaptation_usage', { p_session: sessionId }),
    supabase
      .from('session_swap_requests')
      .select(
        'id, status, kind, reason, decision_note, created_at, to_ps:program_sessions!session_swap_requests_to_program_session_id_fkey(title)',
      )
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false })
      .limit(5),
  ]);
  if (candRes.error || sibRes.error || usageRes.error || reqRes.error) return null;

  const holder = new Map(
    sibRes.data.flatMap((x) => (x.program_session_id ? [[x.program_session_id, x] as const] : [])),
  );
  const options: SwapOption[] = candRes.data.map((c) => {
    const h = holder.get(c.id);
    if (!h) {
      return {
        id: c.id,
        position: c.position,
        title: c.title,
        mainGoal: c.main_goal,
        kind: 'replace',
        hint: 'استبدال: تحلّ محل الجلسة الحالية ولا يعود محتواها لخطة الطفل',
        disabled: false,
      };
    }
    const open = isOpen(h, now);
    return {
      id: c.id,
      position: c.position,
      title: c.title,
      mainGoal: c.main_goal,
      kind: 'reorder',
      hint: open
        ? `تبديل: تُقدَّم أو تؤجَّل بتبادل المحتوى مع الجلسة ${h.position}`
        : `أُنجزت أو بدأت في الجلسة ${h.position}`,
      disabled: !open,
    };
  });

  const usage = usageRes.data?.[0];
  const current = sibRes.data.find((x) => x.id === sessionId);
  return {
    currentTitle: cur.title,
    canRequest: current ? isOpen(current, now) : false,
    used: usage?.used ?? 0,
    cap: usage?.cap ?? 0,
    options,
    requests: reqRes.data.flatMap((r) =>
      STATUSES.has(r.status) && KINDS.has(r.kind)
        ? [
            {
              id: r.id,
              status: r.status as SwapStatus,
              kind: r.kind as SwapKind,
              reason: r.reason,
              decisionNote: r.decision_note,
              toTitle: r.to_ps?.title ?? '',
              createdAt: r.created_at,
            },
          ]
        : [],
    ),
  };
}

export type PendingSwap = {
  id: string;
  instructorName: string;
  kind: SwapKind;
  reason: string;
  createdAt: string;
  position: number;
  planName: string;
  fromTitle: string;
  fromGoal: string;
  toTitle: string;
  toGoal: string;
  used: number;
  cap: number;
};

/** طلبات التكييف المعلّقة لمشرف الجودة (RLS تحصرها فيمن يملك الجودة) مع استهلاك سقف كل خطة. */
export async function getPendingSwaps(): Promise<PendingSwap[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('session_swap_requests')
    .select(
      'id, kind, reason, created_at, session_id, instructors(display_name), sessions!session_swap_requests_session_id_fkey(position, enrollments(program_plans(name))), from_ps:program_sessions!session_swap_requests_from_program_session_id_fkey(title, main_goal), to_ps:program_sessions!session_swap_requests_to_program_session_id_fkey(title, main_goal)',
    )
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(50);
  if (error) return null;
  const rows = await Promise.all(
    data
      .filter((r) => KINDS.has(r.kind))
      .map(async (r) => {
        const u = await supabase.rpc('session_adaptation_usage', { p_session: r.session_id });
        return {
          id: r.id,
          instructorName: r.instructors?.display_name ?? 'مدرب',
          kind: r.kind as SwapKind,
          reason: r.reason,
          createdAt: r.created_at,
          position: r.sessions?.position ?? 0,
          planName: r.sessions?.enrollments?.program_plans?.name ?? '',
          fromTitle: r.from_ps?.title ?? '',
          fromGoal: r.from_ps?.main_goal ?? '',
          toTitle: r.to_ps?.title ?? '',
          toGoal: r.to_ps?.main_goal ?? '',
          used: u.data?.[0]?.used ?? 0,
          cap: u.data?.[0]?.cap ?? 0,
        };
      }),
  );
  return rows;
}

/** نسبة التكييف المعتمدة (الافتراضي 30). */
export async function getAdaptationMaxPercent(): Promise<number> {
  const supabase = await createServerSupabase();
  if (!supabase) return DEFAULT_MAX_PERCENT;
  const { data, error } = await supabase.rpc('curriculum_adaptation_max_percent');
  return error || typeof data !== 'number' ? DEFAULT_MAX_PERCENT : data;
}

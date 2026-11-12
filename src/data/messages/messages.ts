import 'server-only';

import { cairoToday } from '@/lib/cairo-time';
import { firstName } from '@/lib/format';
import { log } from '@/lib/log';
import type { MessageKind } from '@/lib/messages/schemas';
import { weekStartFor } from '@/lib/reports/weekly';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * قراءة الرسائل. كل الاستعلامات بعميل المستخدم فتحصرها RLS في نطاقه (الطفل وولي أمره ومدربه والإدارة).
 * الكتابة لا تتم من هنا أبدًا: دوال القاعدة عبر الإجراءات.
 */

export type CoachMessage = {
  id: string;
  enrollmentId: string;
  childId: string;
  weekStart: string;
  body: string;
  read: boolean;
};

/** رسائل المدرب للطفل (الأحدث أولًا). للطفل: رسائله؛ لولي الأمر: مرّر childId. */
export async function getCoachMessages(
  options: { childId?: string; limit?: number } = {},
): Promise<CoachMessage[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  let q = supabase
    .from('coach_messages')
    .select('id, enrollment_id, child_id, week_start, body, read_at')
    .order('week_start', { ascending: false })
    .limit(options.limit ?? 12);
  if (options.childId) q = q.eq('child_id', options.childId);
  const { data, error } = await q;
  if (error) {
    log.error('getCoachMessages failed', { code: error.code });
    return null;
  }
  return data.map((m) => ({
    id: m.id,
    enrollmentId: m.enrollment_id,
    childId: m.child_id,
    weekStart: m.week_start,
    body: m.body,
    read: m.read_at !== null,
  }));
}

export type ThreadSummary = {
  enrollmentId: string;
  childName: string;
  counterpart: string;
  lastBody: string | null;
  lastAt: string | null;
  unread: number;
};

export type ThreadRole = 'guardian' | 'instructor';

/** محادثات الدور الحالي: اشتراكات فعّالة/موقوفة بمدرب مسند، مع آخر رسالة وعدد غير المقروء. */
export async function getThreadSummaries(role: ThreadRole): Promise<ThreadSummary[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const [enrRes, msgRes] = await Promise.all([
    supabase
      .from('enrollments')
      .select(
        'id, child_profiles(full_name), instructors!enrollments_instructor_id_fkey(display_name), user_profiles(full_name)',
      )
      .in('status', ['active', 'paused'])
      .not('instructor_id', 'is', null),
    supabase
      .from('trainer_messages')
      .select('enrollment_id, sender, body, created_at, read_at')
      .order('created_at', { ascending: false })
      .limit(500),
  ]);
  if (enrRes.error || msgRes.error) {
    log.error('getThreadSummaries failed', { code: enrRes.error?.code ?? msgRes.error?.code });
    return null;
  }

  const other = role === 'guardian' ? 'instructor' : 'guardian';
  const rows = enrRes.data.map((e) => {
    const mine = msgRes.data.filter((m) => m.enrollment_id === e.id);
    const last = mine[0];
    const child = e.child_profiles?.full_name ?? '';
    return {
      enrollmentId: e.id,
      childName: role === 'instructor' ? firstName(child) : child,
      counterpart:
        role === 'guardian'
          ? (e.instructors?.display_name ?? 'المدرب')
          : (e.user_profiles?.full_name ?? 'ولي الأمر'),
      lastBody: last?.body ?? null,
      lastAt: last?.created_at ?? null,
      unread: mine.filter((m) => m.sender === other && m.read_at === null).length,
    };
  });
  return rows.sort((a, b) => (b.lastAt ?? '').localeCompare(a.lastAt ?? ''));
}

export type ThreadMessage = {
  id: string;
  sender: ThreadRole;
  kind: MessageKind;
  body: string;
  createdAt: string;
};

export type Thread = {
  enrollmentId: string;
  childId: string;
  childName: string;
  counterpart: string;
  /** يمكن الإرسال: اشتراك فعّال/موقوف بمدرب مسند. */
  canSend: boolean;
  messages: ThreadMessage[];
};

export async function getThread(enrollmentId: string, role: ThreadRole): Promise<Thread | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const [enrRes, msgRes] = await Promise.all([
    supabase
      .from('enrollments')
      .select(
        'id, status, instructor_id, child_id, child_profiles(full_name), instructors!enrollments_instructor_id_fkey(display_name), user_profiles(full_name)',
      )
      .eq('id', enrollmentId)
      .maybeSingle(),
    supabase
      .from('trainer_messages')
      .select('id, sender, kind, body, created_at')
      .eq('enrollment_id', enrollmentId)
      .order('created_at', { ascending: true })
      .limit(300),
  ]);
  if (enrRes.error || msgRes.error || !enrRes.data) return null;

  const e = enrRes.data;
  const child = e.child_profiles?.full_name ?? '';
  return {
    enrollmentId: e.id,
    childId: e.child_id,
    childName: role === 'instructor' ? firstName(child) : child,
    counterpart:
      role === 'guardian'
        ? (e.instructors?.display_name ?? 'المدرب')
        : (e.user_profiles?.full_name ?? 'ولي الأمر'),
    canSend: (e.status === 'active' || e.status === 'paused') && e.instructor_id !== null,
    messages: msgRes.data.map((m) => ({
      id: m.id,
      sender: m.sender === 'instructor' ? 'instructor' : 'guardian',
      kind: m.kind === 'meeting_request' ? 'meeting_request' : 'message',
      body: m.body,
      createdAt: m.created_at,
    })),
  };
}

export type CoachBoardRow = {
  enrollmentId: string;
  childFirstName: string;
  /** رسالة هذا الأسبوع إن وُجدت. */
  current: string | null;
};

/** أطفال المدرب الفعّالون مع رسالة الأسبوع الحالية لكل منهم. */
export async function getCoachBoard(): Promise<CoachBoardRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const week = weekStartFor(cairoToday());
  if (!week) return null;

  const [enrRes, msgRes] = await Promise.all([
    supabase
      .from('enrollments')
      .select('id, child_profiles(full_name)')
      .eq('status', 'active')
      .not('instructor_id', 'is', null),
    supabase.from('coach_messages').select('enrollment_id, body').eq('week_start', week),
  ]);
  if (enrRes.error || msgRes.error) {
    log.error('getCoachBoard failed', { code: enrRes.error?.code ?? msgRes.error?.code });
    return null;
  }
  const current = new Map(msgRes.data.map((m) => [m.enrollment_id, m.body]));
  return enrRes.data.map((e) => ({
    enrollmentId: e.id,
    childFirstName: firstName(e.child_profiles?.full_name ?? ''),
    current: current.get(e.id) ?? null,
  }));
}

export type AdminMessageRow = {
  id: string;
  kind: 'coach' | 'trainer';
  label: string;
  childName: string;
  body: string;
  createdAt: string;
  hidden: boolean;
};

/** آخر الرسائل للمراجعة والإخفاء (الإدارة فقط؛ RLS تتحقق). */
export async function getAdminMessages(): Promise<AdminMessageRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const [coachRes, trainerRes] = await Promise.all([
    supabase
      .from('coach_messages')
      .select('id, body, created_at, updated_at, hidden_at, child_profiles(full_name)')
      .order('updated_at', { ascending: false })
      .limit(60),
    supabase
      .from('trainer_messages')
      .select(
        'id, sender, kind, body, created_at, hidden_at, enrollments(child_profiles(full_name))',
      )
      .order('created_at', { ascending: false })
      .limit(60),
  ]);
  if (coachRes.error || trainerRes.error) {
    log.error('getAdminMessages failed', {
      code: coachRes.error?.code ?? trainerRes.error?.code,
    });
    return null;
  }
  const rows: AdminMessageRow[] = [
    ...coachRes.data.map((m) => ({
      id: m.id,
      kind: 'coach' as const,
      label: 'رسالة المدرب للطفل',
      childName: m.child_profiles?.full_name ?? '',
      body: m.body,
      createdAt: m.updated_at,
      hidden: m.hidden_at !== null,
    })),
    ...trainerRes.data.map((m) => ({
      id: m.id,
      kind: 'trainer' as const,
      label:
        m.kind === 'meeting_request'
          ? 'طلب لقاء من ولي الأمر'
          : m.sender === 'guardian'
            ? 'رسالة ولي أمر إلى المدرب'
            : 'رسالة المدرب إلى ولي الأمر',
      childName: m.enrollments?.child_profiles?.full_name ?? '',
      body: m.body,
      createdAt: m.created_at,
      hidden: m.hidden_at !== null,
    })),
  ];
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 80);
}

import 'server-only';
import { ageBandFor, ageBandLabel, cairoToday } from '@/lib/age';
import { createServerSupabase } from '@/lib/supabase/server';
import type { Database } from '@/types/supabase';

type EnrollmentStatus = Database['public']['Enums']['enrollment_status'];

export type GuardianChild = { id: string; fullName: string; ageGroup: string; hasAccount: boolean };

export type GuardianEnrollment = {
  id: string;
  childId: string;
  childName: string;
  planName: string;
  status: EnrollmentStatus;
  completedSessions: number;
  totalSessions: number;
  nextSessionAt: string | null;
};

export type GuardianDashboard = {
  children: GuardianChild[];
  enrollments: GuardianEnrollment[];
};

const UPCOMING = new Set(['pending', 'scheduled', 'confirmed']);

/**
 * بيانات لوحة ولي الأمر: أبناؤه واشتراكاته وموعد جلسته القادمة. قراءة فقط.
 * نستعمل عميل المستخدم (لا service_role) فتحصر RLS النتائج في أسرته تلقائيًا.
 * يرجع null عند فشل القراءة ليعرض المستدعي خطأً صادقًا لا حالة فارغة كاذبة.
 */
export async function getGuardianDashboard(): Promise<GuardianDashboard | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const [childrenRes, enrollmentsRes] = await Promise.all([
    supabase
      .from('child_profiles')
      .select('id, full_name, birth_date, account_profile_id')
      .is('archived_at', null)
      .order('created_at', { ascending: true }),
    supabase
      .from('enrollments')
      .select('id, status, child_id, program_plans(name, sessions_count)')
      .order('created_at', { ascending: false }),
  ]);
  if (childrenRes.error || enrollmentsRes.error) return null;

  const today = cairoToday();
  const children: GuardianChild[] = childrenRes.data.map((c) => ({
    id: c.id,
    fullName: c.full_name,
    ageGroup: ageBandLabel(ageBandFor(c.birth_date, today)),
    hasAccount: c.account_profile_id !== null,
  }));
  const nameById = new Map(children.map((c) => [c.id, c.fullName]));

  const enrollmentIds = enrollmentsRes.data.map((e) => e.id);
  const sessionsRes = enrollmentIds.length
    ? await supabase
        .from('sessions')
        .select('enrollment_id, status, scheduled_at')
        .in('enrollment_id', enrollmentIds)
    : { data: [], error: null };
  if (sessionsRes.error) return null;

  const now = Date.now();
  const enrollments: GuardianEnrollment[] = enrollmentsRes.data.map((e) => {
    const mine = sessionsRes.data.filter((s) => s.enrollment_id === e.id);
    const next = mine
      .filter((s) => UPCOMING.has(s.status) && s.scheduled_at !== null)
      .map((s) => s.scheduled_at as string)
      .filter((at) => new Date(at).getTime() > now)
      .sort()[0];
    return {
      id: e.id,
      childId: e.child_id,
      childName: nameById.get(e.child_id) ?? '',
      planName: e.program_plans?.name ?? '',
      status: e.status,
      completedSessions: mine.filter((s) => s.status === 'completed').length,
      totalSessions: e.program_plans?.sessions_count ?? 0,
      nextSessionAt: next ?? null,
    };
  });

  return { children, enrollments };
}

import 'server-only';

import { ageBandFor, ageBandLabel } from '@/lib/age';
import { cairoToday } from '@/lib/cairo-time';
import { createServerSupabase } from '@/lib/supabase/server';
import type { Database } from '@/types/supabase';

type EnrollmentStatus = Database['public']['Enums']['enrollment_status'];

export type GuardianChild = {
  id: string;
  fullName: string;
  ageGroup: string;
  hasAccount: boolean;
  /** حساب أنشأه الابن بنفسه (دور مستخدم) وربطه بكود: يدخل ببريده ولا يُعاد تعيين سره من هنا. */
  selfRegistered: boolean;
};

export type GuardianEnrollment = {
  id: string;
  childId: string;
  childName: string;
  planName: string;
  status: EnrollmentStatus;
  completedSessions: number;
  totalSessions: number;
  nextSessionAt: string | null;
  nextSessionId: string | null;
};

export type GuardianReport = {
  id: string;
  sessionDate: string;
  attended: boolean;
  skill: string;
  summary: string;
  homeRecommendation: string;
};

export type GuardianDashboard = {
  children: GuardianChild[];
  enrollments: GuardianEnrollment[];
  reports: GuardianReport[];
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

  // حسابات الأبناء التي سجّلها أصحابها بأنفسهم (RLS تسمح لولي الأمر بقراءة دور حساب ابنه).
  const accountIds = childrenRes.data
    .map((c) => c.account_profile_id)
    .filter((id): id is string => id !== null);
  const rolesRes = accountIds.length
    ? await supabase.from('user_profiles').select('id, role').in('id', accountIds)
    : { data: [], error: null };
  if (rolesRes.error) return null;
  const selfRegistered = new Set(rolesRes.data.filter((r) => r.role === 'member').map((r) => r.id));

  const today = cairoToday();
  const children: GuardianChild[] = childrenRes.data.map((c) => ({
    id: c.id,
    fullName: c.full_name,
    ageGroup: ageBandLabel(ageBandFor(c.birth_date, today)),
    hasAccount: c.account_profile_id !== null,
    selfRegistered: c.account_profile_id !== null && selfRegistered.has(c.account_profile_id),
  }));
  const nameById = new Map(children.map((c) => [c.id, c.fullName]));

  const enrollmentIds = enrollmentsRes.data.map((e) => e.id);
  const sessionsRes = enrollmentIds.length
    ? await supabase
        .from('sessions')
        .select('id, enrollment_id, status, scheduled_at')
        .in('enrollment_id', enrollmentIds)
    : { data: [], error: null };
  if (sessionsRes.error) return null;

  const now = Date.now();
  const enrollments: GuardianEnrollment[] = enrollmentsRes.data.map((e) => {
    const mine = sessionsRes.data.filter((s) => s.enrollment_id === e.id);
    // نبقي الجلسة «قادمة» حتى تنتهي نافذة الدخول (60 دقيقة بعد بدايتها) كي يجد الناس زر الانضمام.
    const next = mine
      .filter((s) => UPCOMING.has(s.status) && s.scheduled_at !== null)
      .map((s) => ({ id: s.id, at: s.scheduled_at as string }))
      .filter((s) => new Date(s.at).getTime() > now - 60 * 60 * 1000)
      .sort((a, b) => a.at.localeCompare(b.at))[0];
    return {
      id: e.id,
      childId: e.child_id,
      childName: nameById.get(e.child_id) ?? '',
      planName: e.program_plans?.name ?? '',
      status: e.status,
      completedSessions: mine.filter((s) => s.status === 'completed').length,
      totalSessions: e.program_plans?.sessions_count ?? 0,
      nextSessionAt: next?.at ?? null,
      nextSessionId: next?.id ?? null,
    };
  });

  // آخر التقارير (RLS تحصرها في أسرتي). عنوان الجلسة من العرض المختصر المعتمد لا من جدول المنهج.
  const reportsRes = await supabase
    .from('session_reports')
    .select(
      'id, attendance, summary, home_recommendation, sessions(position, scheduled_at, enrollment_id)',
    )
    .order('created_at', { ascending: false })
    .limit(3);
  if (reportsRes.error) return null;

  const programByEnrollment = new Map<string, string>();
  const planIds = new Set<string>();
  for (const e of enrollmentsRes.data) planIds.add(e.id);
  const outlineCache = new Map<string, Map<number, string>>();
  if (reportsRes.data.length > 0) {
    const { data: plans } = await supabase
      .from('enrollments')
      .select('id, program_plans(program_id)')
      .in('id', [...planIds]);
    plans?.forEach((p) => {
      if (p.program_plans?.program_id) programByEnrollment.set(p.id, p.program_plans.program_id);
    });
    for (const programId of new Set(programByEnrollment.values())) {
      const { data: rows } = await supabase.rpc('program_outline', { p_program: programId });
      outlineCache.set(programId, new Map((rows ?? []).map((r) => [r.session_position, r.title])));
    }
  }

  const reports: GuardianReport[] = reportsRes.data.flatMap((r) => {
    const s = r.sessions;
    if (!s?.scheduled_at) return [];
    const programId = programByEnrollment.get(s.enrollment_id);
    const title = programId ? outlineCache.get(programId)?.get(s.position) : undefined;
    return [
      {
        id: r.id,
        sessionDate: s.scheduled_at,
        attended: r.attendance === 'present',
        skill: title ?? `الجلسة ${s.position}`,
        summary: r.summary ?? '',
        homeRecommendation: r.home_recommendation ?? '',
      },
    ];
  });

  return { children, enrollments, reports };
}

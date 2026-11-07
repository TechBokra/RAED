import 'server-only';

import { ageInYears } from '@/lib/age';
import { cairoToday } from '@/lib/cairo-time';
import { firstName } from '@/lib/format';
import { type AvailabilityWindow, parseSchedule } from '@/lib/instructor/availability';
import type { CharterStatus } from '@/lib/instructor/charter';
import { fillPipeline, type PipelineStepState } from '@/lib/instructor/pipeline';
import { createServerSupabase } from '@/lib/supabase/server';
import type { Database } from '@/types/supabase';

export type InstructorSession = {
  id: string;
  position: number;
  title: string;
  scheduledAt: string;
  status: Database['public']['Enums']['session_status'];
  /** الاسم الأول فقط: لا نعرض الاسم الكامل للمدرب (تقليل بيانات الطفل). */
  childFirstName: string;
  childId: string;
  enrollmentId: string;
  /** عمر الطفل بالسنوات (من تاريخ الميلاد، دون عرض التاريخ نفسه). */
  childAge: number | null;
  hasReport: boolean;
};

const OPEN = ['pending', 'scheduled', 'confirmed'];

export async function getInstructorSessions(): Promise<InstructorSession[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('sessions')
    .select(
      'id, position, status, scheduled_at, enrollment_id, program_sessions(title), enrollments(child_id, child_profiles(full_name, birth_date)), session_reports(id)',
    )
    .not('scheduled_at', 'is', null)
    .neq('status', 'cancelled')
    .order('scheduled_at', { ascending: true })
    .limit(200);
  if (error) return null;

  return data.flatMap((s) => {
    if (!s.scheduled_at) return [];
    const fullName = s.enrollments?.child_profiles?.full_name ?? '';
    const birthDate = s.enrollments?.child_profiles?.birth_date ?? null;
    return [
      {
        id: s.id,
        position: s.position,
        title: s.program_sessions?.title ?? '',
        scheduledAt: s.scheduled_at,
        status: s.status,
        childFirstName: firstName(fullName),
        childId: s.enrollments?.child_id ?? '',
        enrollmentId: s.enrollment_id,
        childAge: birthDate ? ageInYears(birthDate, cairoToday()) : null,
        hasReport: Array.isArray(s.session_reports)
          ? s.session_reports.length > 0
          : Boolean(s.session_reports),
      },
    ];
  });
}

function needsReport(s: InstructorSession, now: number = Date.now()): boolean {
  return OPEN.includes(s.status) && !s.hasReport && new Date(s.scheduledAt).getTime() <= now;
}

export async function getSessionForReport(id: string): Promise<InstructorSession | null> {
  const all = await getInstructorSessions();
  return all?.find((s) => s.id === id) ?? null;
}

/**
 * هل يملك المدرب إلغاء هذه الجلسة؟ null: لا (مضت أو أُغلقت)؛ 'notice': قبل 24 ساعة فأكثر؛ 'late': أقل من 24 ساعة.
 * نفس عتبة instructor_cancel_session في القاعدة.
 */
export function cancelMode(
  s: Pick<InstructorSession, 'status' | 'scheduledAt'>,
  now: number = Date.now(),
): 'notice' | 'late' | null {
  if (!OPEN.includes(s.status)) return null;
  const left = new Date(s.scheduledAt).getTime() - now;
  if (left <= 0) return null;
  return left >= 24 * 60 * 60 * 1000 ? 'notice' : 'late';
}

/** تقسيم الجلسات: تقارير مطلوبة (مضى موعدها بلا تقرير) والقادمة. الوقت يُؤخذ هنا لا في المكوّن. */
export function partitionSessions(sessions: InstructorSession[], now: number = Date.now()) {
  const pendingReports = sessions.filter((s) => needsReport(s, now));
  const upcoming = sessions.filter(
    (s) => new Date(s.scheduledAt).getTime() > now && !pendingReports.includes(s),
  );
  return { pendingReports, upcoming };
}

/** جدول توافري الأسبوعي. RLS تحصره في صفي (instructors_select_own). */
export async function getMyAvailability(): Promise<AvailabilityWindow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data, error } = await supabase
    .from('instructors')
    .select('weekly_schedule')
    .eq('user_id', auth.user.id)
    .maybeSingle();
  if (error || !data) return null;
  return parseSchedule(data.weekly_schedule);
}

/** مسار اعتمادي: المراحل بترتيبها، أو null للمدرب السابق للمسار (لا يحتاجه). RLS تحصره في صفي. */
export async function getMyPipeline(): Promise<{
  exempt: boolean;
  status: Database['public']['Enums']['instructor_status'];
  steps: PipelineStepState[];
  charter: CharterStatus;
} | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const [instRes, stepsRes, sgRes] = await Promise.all([
    supabase
      .from('instructors')
      .select('id, status, pipeline_exempt')
      .eq('user_id', auth.user.id)
      .maybeSingle(),
    supabase.from('trainer_pipeline_steps').select('step, status, score, note, recorded_at'),
    supabase
      .from('trainer_safeguarding')
      .select('charter_version, charter_accepted_at, module_completed_at')
      .maybeSingle(),
  ]);
  if (instRes.error || !instRes.data || stepsRes.error || sgRes.error) return null;
  return {
    exempt: instRes.data.pipeline_exempt,
    status: instRes.data.status,
    charter: {
      signedVersion: sgRes.data?.charter_version ?? null,
      signedAt: sgRes.data?.charter_accepted_at ?? null,
      moduleCompletedAt: sgRes.data?.module_completed_at ?? null,
    },
    steps: fillPipeline(
      stepsRes.data.map((r) => ({
        step: r.step,
        status: r.status,
        score: r.score,
        note: r.note,
        recordedAt: r.recorded_at,
      })),
    ),
  };
}

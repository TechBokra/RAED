import 'server-only';

import type { IntroStatus } from '@/lib/intake/schemas';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

export type AdminIntro = {
  id: string;
  status: IntroStatus;
  childName: string;
  guardianName: string;
  guardianPhone: string | null;
  note: string | null;
  instructorName: string | null;
  scheduledAt: string | null;
  meetingUrl: string | null;
  createdAt: string;
  hasAssessment: boolean;
  hasObservation: boolean;
};

export type IntakeAdminData = {
  intros: AdminIntro[];
  instructors: { id: string; displayName: string }[];
};

/** طلبات الجلسات التعريفية (الأحدث أولًا) والمدربون النشطون للإسناد. RLS تقصرها على الصلاحيات. */
export async function getIntakeAdminData(): Promise<IntakeAdminData | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const [intros, instructors, assessments, observations] = await Promise.all([
    supabase
      .from('intro_sessions')
      .select(
        'id, status, child_id, note, scheduled_at, meeting_url, created_at, instructors(display_name), child_profiles(full_name), guardian:user_profiles!intro_sessions_guardian_id_fkey(full_name, phone)',
      )
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('instructors')
      .select('id, display_name')
      .eq('status', 'active')
      .order('display_name'),
    supabase.from('intake_assessments').select('child_id'),
    supabase.from('coach_observations').select('intro_session_id'),
  ]);
  if (intros.error || instructors.error || assessments.error || observations.error) {
    log.error('getIntakeAdminData failed', {
      code:
        intros.error?.code ??
        instructors.error?.code ??
        assessments.error?.code ??
        observations.error?.code,
    });
    return null;
  }

  const withAssessment = new Set(assessments.data.map((a) => a.child_id));
  const withObservation = new Set(observations.data.map((o) => o.intro_session_id));

  return {
    intros: intros.data.map((i) => ({
      id: i.id,
      status: i.status as IntroStatus,
      childName: i.child_profiles?.full_name ?? '—',
      guardianName: i.guardian?.full_name ?? '—',
      guardianPhone: i.guardian?.phone ?? null,
      note: i.note,
      instructorName: i.instructors?.display_name ?? null,
      scheduledAt: i.scheduled_at,
      meetingUrl: i.meeting_url,
      createdAt: i.created_at,
      hasAssessment: withAssessment.has(i.child_id),
      hasObservation: withObservation.has(i.id),
    })),
    instructors: instructors.data.map((x) => ({ id: x.id, displayName: x.display_name })),
  };
}

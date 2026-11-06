import 'server-only';

import { INTAKE_VERSION } from '@/lib/intake/questionnaire';
import type { IntroStatus } from '@/lib/intake/schemas';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

export type ChildIntake = {
  child: { id: string; fullName: string };
  assessment: {
    ratings: Record<string, number>;
    goals: string | null;
    concerns: string | null;
    strengths: string | null;
    updatedAt: string;
  } | null;
  intro: {
    id: string;
    status: IntroStatus;
    scheduledAt: string | null;
    meetingUrl: string | null;
    instructorName: string | null;
    note: string | null;
  } | null;
};

function toRatings(value: unknown): Record<string, number> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(value)) if (typeof v === 'number') out[k] = v;
  return out;
}

/** استبيان الابن وحالة جلسته التعريفية لولي الأمر. null = غير موجود أو تعذّر التحميل. */
export async function getChildIntake(childId: string): Promise<ChildIntake | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const [child, assessment, intro] = await Promise.all([
    supabase
      .from('child_profiles')
      .select('id, full_name')
      .eq('id', childId)
      .is('archived_at', null)
      .maybeSingle(),
    supabase
      .from('intake_assessments')
      .select('ratings, goals, concerns, strengths, updated_at')
      .eq('child_id', childId)
      .eq('version', INTAKE_VERSION)
      .maybeSingle(),
    supabase
      .from('intro_sessions')
      .select('id, status, scheduled_at, meeting_url, note, instructors(display_name)')
      .eq('child_id', childId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (child.error || assessment.error || intro.error) {
    log.error('getChildIntake failed', {
      code: child.error?.code ?? assessment.error?.code ?? intro.error?.code,
    });
    return null;
  }
  if (!child.data) return null;

  return {
    child: { id: child.data.id, fullName: child.data.full_name },
    assessment: assessment.data
      ? {
          ratings: toRatings(assessment.data.ratings),
          goals: assessment.data.goals,
          concerns: assessment.data.concerns,
          strengths: assessment.data.strengths,
          updatedAt: assessment.data.updated_at,
        }
      : null,
    intro: intro.data
      ? {
          id: intro.data.id,
          status: intro.data.status as IntroStatus,
          scheduledAt: intro.data.scheduled_at,
          meetingUrl: intro.data.meeting_url,
          instructorName: intro.data.instructors?.display_name ?? null,
          note: intro.data.note,
        }
      : null,
  };
}

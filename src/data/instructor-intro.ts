import 'server-only';

import { INTAKE_VERSION } from '@/lib/intake/questionnaire';
import type { IntroStatus } from '@/lib/intake/schemas';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

export type InstructorIntro = {
  id: string;
  status: IntroStatus;
  scheduledAt: string;
  /** حان موعد الجلسة (تُفتح الملاحظات). */
  due: boolean;
  meetingUrl: string | null;
  /** الاسم الأول فقط، كما في بقية صفحات المدرب. */
  childFirstName: string;
  assessment: {
    ratings: Record<string, number>;
    goals: string | null;
    concerns: string | null;
    strengths: string | null;
  } | null;
  observation: {
    ratings: Record<string, number>;
    summary: string;
    suggestedDomain: string | null;
  } | null;
};

function toRatings(value: unknown): Record<string, number> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(value)) if (typeof v === 'number') out[k] = v;
  return out;
}

/** الجلسات التعريفية المسندة للمدرب مع استبيان ولي الأمر وملاحظاته السابقة. */
export async function getInstructorIntros(): Promise<InstructorIntro[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('intro_sessions')
    .select('id, status, child_id, scheduled_at, meeting_url, child_profiles(full_name)')
    .in('status', ['scheduled', 'completed'])
    .order('scheduled_at', { ascending: false })
    .limit(100);
  if (error) {
    log.error('getInstructorIntros failed', { code: error.code });
    return null;
  }
  if (data.length === 0) return [];

  const childIds = [...new Set(data.map((i) => i.child_id))];
  const [assessments, observations] = await Promise.all([
    supabase
      .from('intake_assessments')
      .select('child_id, ratings, goals, concerns, strengths')
      .eq('version', INTAKE_VERSION)
      .in('child_id', childIds),
    supabase
      .from('coach_observations')
      .select('intro_session_id, ratings, summary, suggested_domain')
      .in(
        'intro_session_id',
        data.map((i) => i.id),
      ),
  ]);
  if (assessments.error || observations.error) {
    log.error('getInstructorIntros: details failed', {
      code: assessments.error?.code ?? observations.error?.code,
    });
    return null;
  }

  const now = Date.now();
  return data.flatMap((i) => {
    if (!i.scheduled_at) return [];
    const a = assessments.data.find((x) => x.child_id === i.child_id);
    const o = observations.data.find((x) => x.intro_session_id === i.id);
    return [
      {
        id: i.id,
        status: i.status as IntroStatus,
        scheduledAt: i.scheduled_at,
        due: new Date(i.scheduled_at).getTime() <= now,
        meetingUrl: i.meeting_url,
        childFirstName: (i.child_profiles?.full_name ?? '').split(/\s+/)[0] ?? '',
        assessment: a
          ? {
              ratings: toRatings(a.ratings),
              goals: a.goals,
              concerns: a.concerns,
              strengths: a.strengths,
            }
          : null,
        observation: o
          ? {
              ratings: toRatings(o.ratings),
              summary: o.summary,
              suggestedDomain: o.suggested_domain,
            }
          : null,
      },
    ];
  });
}

import 'server-only';

import type { IntakeSummaryData } from '@/components/intake/IntakeSummary';
import { INTAKE_VERSION } from '@/lib/intake/questionnaire';
import { toRatings } from '@/lib/intake/scoring';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * استبيان ولي الأمر لطفلٍ مسند للمدرب (تسمح به RLS عبر instructor_can_see_intake).
 * null عند فشل القراءة؛ `{ assessment: null }` حين لم يُرسل الاستبيان بعد.
 */
export async function getChildIntakeForInstructor(
  childId: string,
): Promise<{ assessment: IntakeSummaryData | null } | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('intake_assessments')
    .select('ratings, goals, concerns, strengths')
    .eq('child_id', childId)
    .eq('version', INTAKE_VERSION)
    .maybeSingle();
  if (error) {
    log.error('getChildIntakeForInstructor failed', { code: error.code });
    return null;
  }
  return {
    assessment: data
      ? {
          ratings: toRatings(data.ratings),
          goals: data.goals,
          concerns: data.concerns,
          strengths: data.strengths,
        }
      : null,
  };
}

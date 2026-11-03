'use server';

import { revalidatePath } from 'next/cache';

import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission } from '@/lib/auth/session';
import { formOptional } from '@/lib/forms';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE, UNEXPECTED_ERROR } from '@/lib/result';
import { qaReviewSchema } from '@/lib/session-support/schemas';
import { createServerSupabase } from '@/lib/supabase/server';

/** مراجعة جودة لجلسة مكتملة. المراجع هو المستخدم الحالي (تفرضه سياسة القاعدة أيضًا). */
export async function addQaReviewAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requirePermission('canReviewQuality');
  const parsed = qaReviewSchema.safeParse({
    sessionId: formOptional(formData, 'sessionId'),
    score: formOptional(formData, 'score'),
    notes: formOptional(formData, 'notes'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.from('session_qa_reviews').insert({
    session_id: parsed.data.sessionId,
    reviewer_id: profile.id,
    score: parsed.data.score,
    notes: parsed.data.notes ?? null,
  });
  if (error) {
    console.error('addQaReview failed', { code: error.code });
    return fail(error.code === '42501' ? 'ليست لديك صلاحية على هذه الجلسة.' : UNEXPECTED_ERROR);
  }
  revalidatePath('/admin/quality');
  return ok({ message: 'سُجّلت مراجعة الجودة.' });
}

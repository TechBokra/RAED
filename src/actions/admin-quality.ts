'use server';

import { revalidatePath } from 'next/cache';
import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission } from '@/lib/auth/session';
import { UNEXPECTED_ERROR, fail, ok, type Result } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';
import { qaReviewSchema } from '@/lib/support/qa-schema';

export type QaState = Result<{ message: string }> | null;

function str(formData: FormData, key: string): string | undefined {
  const v = formData.get(key);
  return typeof v === 'string' && v.trim() !== '' ? v : undefined;
}

/** مراجعة جودة لجلسة مكتملة. المراجع هو المستخدم الحالي (تفرضه سياسة القاعدة أيضًا). */
export async function addQaReviewAction(_prev: QaState, formData: FormData): Promise<QaState> {
  const profile = await requirePermission('canReviewQuality');
  const parsed = qaReviewSchema.safeParse({
    sessionId: str(formData, 'sessionId'),
    score: str(formData, 'score'),
    notes: str(formData, 'notes'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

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

'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { requireRole } from '@/lib/auth/session';
import { parseAnswerForm } from '@/lib/engagement/answer';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

const assignmentSchema = z.object({ assignmentId: z.uuid() });

/**
 * إرسال إجابة التحدي اليومي. التصحيح والنقاط داخل دالة القاعدة: النقاط على الإتمام لا على صحة الإجابة،
 * والمفتاح لا يغادر القاعدة. لا نُظهر للطفل «صح/خطأ» أبدًا، فنتجاهل ناتج الدالة هنا.
 */
export async function submitChallengeAnswerAction(formData: FormData): Promise<void> {
  await requireRole(['student', 'member']);
  const parsed = assignmentSchema.safeParse({ assignmentId: formData.get('assignmentId') });
  const answer = parseAnswerForm(formData);
  if (!parsed.success || !answer) redirect('/student?e=choice');

  const supabase = await createServerSupabase();
  if (!supabase) redirect('/student?e=service');

  const { error } = await supabase.rpc('submit_challenge_answer', {
    p_assignment: parsed.data.assignmentId,
    p_response: answer.kind === 'sequence' ? { order: answer.order } : { choice: answer.choice },
  });
  if (error) {
    log.error('submitChallengeAnswer failed', { code: error.code });
    redirect('/student?e=failed');
  }

  revalidatePath('/student');
  redirect('/student');
}

const completeSchema = z.object({ activityId: z.uuid() });

/**
 * إتمام نشاط من مسار الأسبوع لا يُجاب عنه (مهمة التطبيق أو التمهيد): زر واحد بلا حالة سلبية.
 * النقاط والهدف الأسبوعي والشارات كلها داخل دالة القاعدة التي تتحقق من مالك النشاط ومهلة الإجابة.
 */
export async function completeActivityAction(formData: FormData): Promise<void> {
  await requireRole(['student', 'member']);
  const parsed = completeSchema.safeParse({ activityId: formData.get('activityId') });
  if (!parsed.success) redirect('/student?e=failed');

  const supabase = await createServerSupabase();
  if (!supabase) redirect('/student?e=service');

  const { error } = await supabase.rpc('complete_daily_activity', {
    p_activity: parsed.data.activityId,
  });
  if (error) {
    log.error('completeActivity failed', { code: error.code });
    redirect('/student?e=failed');
  }

  revalidatePath('/student');
  redirect('/student');
}

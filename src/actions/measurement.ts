'use server';

import { revalidatePath } from 'next/cache';

import { requireUser } from '@/lib/auth/session';
import { dbFail } from '@/lib/db-errors';
import { formString, parseInput } from '@/lib/forms';
import { collectAnswers, submitSchema } from '@/lib/measurement/schemas';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * حفظ إجابات مقياس (مدرب / ولي أمر / طفل). القاعدة تحدد مصدر المستخدم وتوقيت النقطة وتتحقق من البنود؛
 * يمكن إعادة الإرسال لتعديل الإجابات ما دامت النقطة مفتوحة.
 */
export async function submitMeasurementAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const parsed = parseInput(submitSchema, {
    enrollmentId: formString(formData, 'enrollmentId'),
    point: formString(formData, 'point'),
    source: formString(formData, 'source'),
    answers: collectAnswers(formData.entries()),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('submit_measurement', {
    p_enrollment: parsed.data.enrollmentId,
    p_point: parsed.data.point,
    p_source: parsed.data.source,
    p_answers: parsed.data.answers,
  });
  if (error) return dbFail('submitMeasurement failed', error);
  revalidatePath(`/measurement/${parsed.data.enrollmentId}`);
  return ok({ message: 'حُفظت إجاباتك. شكرًا لك.' });
}

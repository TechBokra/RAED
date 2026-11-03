'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/auth/session';
import { addChildSchema } from '@/lib/children/schemas';
import { UNEXPECTED_ERROR, fail, type Result } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';
import { firstIssue } from '@/lib/auth/schemas';

export type ChildFormState = Result<{ message: string }> | null;

function formValue(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

/** إضافة ابن لولي الأمر الحالي. الدور والملكية تُفرضان بـRLS ومُشغِّل القاعدة أيضًا. */
export async function addChildAction(
  _prev: ChildFormState,
  formData: FormData,
): Promise<ChildFormState> {
  const profile = await requireRole(['guardian']);

  const parsed = addChildSchema.safeParse({
    fullName: formValue(formData, 'fullName'),
    birthDate: formValue(formData, 'birthDate'),
    gender: formValue(formData, 'gender'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد. حاول لاحقًا.');

  const { error } = await supabase.from('child_profiles').insert({
    guardian_id: profile.id,
    full_name: parsed.data.fullName,
    birth_date: parsed.data.birthDate,
    gender:
      parsed.data.gender === 'male' || parsed.data.gender === 'female' ? parsed.data.gender : null,
  });
  if (error) {
    console.error('addChild failed', { code: error.code }); // بلا بيانات الطفل في السجلات
    return fail(UNEXPECTED_ERROR);
  }

  revalidatePath('/account');
  redirect('/account');
}

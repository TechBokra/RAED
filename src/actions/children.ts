'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { firstIssue } from '@/lib/auth/schemas';
import { requireRole } from '@/lib/auth/session';
import { addChildSchema } from '@/lib/children/schemas';
import { formString } from '@/lib/forms';
import { type ActionState, fail, SERVICE_UNAVAILABLE, UNEXPECTED_ERROR } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

/** إضافة ابن لولي الأمر الحالي. الدور والملكية تُفرضان بـRLS ومُشغِّل القاعدة أيضًا. */
export async function addChildAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireRole(['guardian']);

  const parsed = addChildSchema.safeParse({
    fullName: formString(formData, 'fullName'),
    birthDate: formString(formData, 'birthDate'),
    gender: formString(formData, 'gender'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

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

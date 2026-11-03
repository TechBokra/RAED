'use server';

import { redirect } from 'next/navigation';
import { authErrorMessage } from '@/lib/auth/errors';
import { homePathForRole, safeNextPath } from '@/lib/auth/roles';
import { firstIssue, signInSchema, signUpSchema } from '@/lib/auth/schemas';
import { UNEXPECTED_ERROR, fail, ok, type Result } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

/** حالة النموذج: لا شيء بعد، أو نتيجة العملية الأخيرة. */
export type AuthFormState = Result<{ message: string }> | null;

function formValue(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

function siteUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  return raw && raw.startsWith('http') ? raw : null;
}

/** تسجيل ولي أمر. الدور guardian يفرضه مُشغِّل القاعدة دائمًا، لا يُرسَل من هنا. */
export async function signUpAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signUpSchema.safeParse({
    fullName: formValue(formData, 'fullName'),
    email: formValue(formData, 'email'),
    password: formValue(formData, 'password'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد. حاول لاحقًا.');

  const base = siteUrl();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      ...(base ? { emailRedirectTo: `${base}/auth/callback` } : {}),
    },
  });
  if (error) return fail(authErrorMessage(error.code));

  // جلسة فورية = التأكيد بالبريد معطّل في المشروع؛ وإلا ننتظر رابط التأكيد.
  if (data.session) redirect(homePathForRole('guardian'));
  return ok({ message: 'أرسلنا لك رسالة لتأكيد البريد. افتحها لإكمال التسجيل.' });
}

export async function signInAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse({
    email: formValue(formData, 'email'),
    password: formValue(formData, 'password'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد. حاول لاحقًا.');

  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return fail(authErrorMessage(error?.code));

  const { data: profile, error: profileError } = await supabase
    .from('user_profiles')
    .select('role, suspended_at, archived_at')
    .eq('id', data.user.id)
    .maybeSingle();
  if (profileError || !profile) {
    await supabase.auth.signOut();
    return fail(UNEXPECTED_ERROR);
  }
  if (profile.suspended_at !== null || profile.archived_at !== null) {
    await supabase.auth.signOut();
    return fail('هذا الحساب موقوف. تواصل مع الدعم.');
  }

  redirect(safeNextPath(formValue(formData, 'next'), homePathForRole(profile.role)));
}

export async function signOutAction(): Promise<void> {
  const supabase = await createServerSupabase();
  if (supabase) await supabase.auth.signOut();
  redirect('/');
}

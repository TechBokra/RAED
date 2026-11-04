'use server';

import { redirect } from 'next/navigation';

import { isFeatureEnabled } from '@/data/feature-flags';
import { authErrorMessage } from '@/lib/auth/errors';
import { homePathForRole, safeNextPath } from '@/lib/auth/roles';
import {
  firstIssue,
  forgotPasswordSchema,
  memberSignUpSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from '@/lib/auth/schemas';
import { formString } from '@/lib/forms';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE, UNEXPECTED_ERROR } from '@/lib/result';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';
import { createServerSupabase } from '@/lib/supabase/server';

function siteUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  return raw && raw.startsWith('http') ? raw : null;
}

/** تسجيل ولي أمر. الدور guardian يفرضه مُشغِّل القاعدة دائمًا، لا يُرسَل من هنا. */
export async function signUpAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await isFeatureEnabled('signup.open'))) return fail(FEATURE_CLOSED_MESSAGES['signup.open']);
  const parsed = signUpSchema.safeParse({
    fullName: formString(formData, 'fullName'),
    email: formString(formData, 'email'),
    password: formString(formData, 'password'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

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

/**
 * تسجيل «مستخدم» (13–18 سنة). الخادم يتحقق من العمر هنا، ومُشغِّل القاعدة يتحقق مرة ثانية قبل منح الدور member.
 * لا اشتراك قبل ربط الحساب بولي أمر بكود (انظر /member).
 */
export async function signUpMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await isFeatureEnabled('members.signup_open'))) {
    return fail(FEATURE_CLOSED_MESSAGES['members.signup_open']);
  }
  const parsed = memberSignUpSchema.safeParse({
    fullName: formString(formData, 'fullName'),
    email: formString(formData, 'email'),
    password: formString(formData, 'password'),
    birthDate: formString(formData, 'birthDate'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const base = siteUrl();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        signup_kind: 'member',
        birth_date: parsed.data.birthDate,
      },
      ...(base ? { emailRedirectTo: `${base}/auth/callback` } : {}),
    },
  });
  if (error) return fail(authErrorMessage(error.code));

  if (data.session) redirect(homePathForRole('member'));
  return ok({ message: 'أرسلنا لك رسالة لتأكيد البريد. افتحها لإكمال التسجيل.' });
}

export async function signInAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signInSchema.safeParse({
    email: formString(formData, 'email'),
    password: formString(formData, 'password'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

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

  redirect(safeNextPath(formString(formData, 'next'), homePathForRole(profile.role)));
}

export async function signOutAction(): Promise<void> {
  const supabase = await createServerSupabase();
  if (supabase) await supabase.auth.signOut();
  redirect('/');
}

/**
 * طلب رابط إعادة تعيين كلمة المرور. الرد واحد دائمًا (موجود أو لا) كي لا نكشف أي بريد مسجّل.
 * الرابط يمر عبر /auth/callback ثم /reset-password (جلسة استرداد قصيرة).
 */
export async function requestPasswordResetAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formString(formData, 'email') });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const base = siteUrl();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    ...(base ? { redirectTo: `${base}/auth/callback?next=/reset-password` } : {}),
  });
  // نُظهر فقط أخطاء التحديد/الخدمة؛ أي خطأ آخر لا يغيّر الرد حتى لا نكشف وجود الحساب.
  if (
    error &&
    (error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit')
  ) {
    return fail(authErrorMessage(error.code));
  }
  if (error) console.error('requestPasswordReset failed', { code: error.code });
  return ok({
    message: 'إن كان البريد مسجّلًا لدينا فقد أرسلنا إليه رابط إعادة تعيين كلمة المرور.',
  });
}

/** تعيين كلمة مرور جديدة لمستخدم لديه جلسة (استرداد أو دخول عادي). */
export async function updatePasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formString(formData, 'password'),
    confirm: formString(formData, 'confirm'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail('انتهت صلاحية الرابط. اطلب رابطًا جديدًا.');

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail(authErrorMessage(error.code));

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('role')
    .eq('id', auth.user.id)
    .maybeSingle();
  redirect(profile ? homePathForRole(profile.role) : '/login');
}

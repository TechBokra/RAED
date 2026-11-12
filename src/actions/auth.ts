'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { getFeatureFlags, isFeatureEnabled } from '@/data/site/feature-flags';
import { actionAllowed, TOO_MANY_ATTEMPTS } from '@/lib/action-rate-limit';
import { authErrorMessage } from '@/lib/auth/errors';
import { homePathForRole, safeNextPath } from '@/lib/auth/roles';
import {
  forgotPasswordSchema,
  memberSignUpSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from '@/lib/auth/schemas';
import { formString, parseInput } from '@/lib/forms';
import {
  ATTRIBUTION_COOKIE,
  attributionMetadata,
  decodeAttribution,
} from '@/lib/growth/attribution';
import { log } from '@/lib/log';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE, UNEXPECTED_ERROR } from '@/lib/result';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';
import { resolveSiteUrl } from '@/lib/site/public-url';
import { createServerSupabase } from '@/lib/supabase/server';

function siteUrl(): string | null {
  return resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
}

/** تسجيل ولي أمر. الدور guardian يفرضه مُشغِّل القاعدة دائمًا، لا يُرسَل من هنا. */
export async function signUpAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await actionAllowed('signUp'))) return fail(TOO_MANY_ATTEMPTS);
  const flags = await getFeatureFlags();
  if (!flags['signup.open']) return fail(FEATURE_CLOSED_MESSAGES['signup.open']);
  const parsed = parseInput(signUpSchema, {
    fullName: formString(formData, 'fullName'),
    email: formString(formData, 'email'),
    password: formString(formData, 'password'),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  // قناة الوصول وكود الدعوة: كلٌّ بمفتاحه، والمغلق لا يمرّ منه شيء. لا تُطبَّق على حساب «مستخدم» (قاصر).
  const attribution = attributionMetadata(
    decodeAttribution((await cookies()).get(ATTRIBUTION_COOKIE)?.value),
    { tracking: flags['growth.source_tracking'], invite: flags['growth.invite_friend'] },
  );

  const base = siteUrl();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName, ...attribution },
      ...(base ? { emailRedirectTo: `${base}/auth/callback` } : {}),
    },
  });
  if (error) return fail(authErrorMessage(error.code));

  // جلسة فورية = التأكيد بالبريد معطّل في المشروع؛ وإلا ننتظر رابط التأكيد.
  if (data.session) redirect(homePathForRole('guardian'));
  return ok({ message: 'أرسلنا لك رسالة لتأكيد البريد. افتحها لإكمال التسجيل.' });
}

/**
 * تسجيل «مستخدم» (15–18 سنة). الخادم يتحقق من العمر هنا، ومُشغِّل القاعدة يتحقق مرة ثانية قبل منح الدور member.
 * لا اشتراك قبل ربط الحساب بولي أمر بكود (انظر /member).
 */
export async function signUpMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await actionAllowed('signUp'))) return fail(TOO_MANY_ATTEMPTS);
  if (!(await isFeatureEnabled('members.signup_open'))) {
    return fail(FEATURE_CLOSED_MESSAGES['members.signup_open']);
  }
  const parsed = parseInput(memberSignUpSchema, {
    fullName: formString(formData, 'fullName'),
    email: formString(formData, 'email'),
    password: formString(formData, 'password'),
    birthDate: formString(formData, 'birthDate'),
  });
  if (!parsed.success) return parsed;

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
  if (!(await actionAllowed('signIn'))) return fail(TOO_MANY_ATTEMPTS);
  const parsed = parseInput(signInSchema, {
    email: formString(formData, 'email'),
    password: formString(formData, 'password'),
  });
  if (!parsed.success) return parsed;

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
  if (!(await actionAllowed('passwordReset'))) return fail(TOO_MANY_ATTEMPTS);
  const parsed = parseInput(forgotPasswordSchema, { email: formString(formData, 'email') });
  if (!parsed.success) return parsed;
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
  if (error) log.error('requestPasswordReset failed', { code: error.code });
  return ok({
    message: 'إن كان البريد مسجّلًا لدينا فقد أرسلنا إليه رابط إعادة تعيين كلمة المرور.',
  });
}

/** تعيين كلمة مرور جديدة لمستخدم لديه جلسة (استرداد أو دخول عادي). */
export async function updatePasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = parseInput(resetPasswordSchema, {
    password: formString(formData, 'password'),
    confirm: formString(formData, 'confirm'),
  });
  if (!parsed.success) return parsed;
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

'use server';

import { revalidatePath } from 'next/cache';

import { isFeatureEnabled } from '@/data/feature-flags';
import { firstIssue } from '@/lib/auth/schemas';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { generatePassword } from '@/lib/children/credentials';
import { dbUserMessage } from '@/lib/db-errors';
import { formOptional, formString, formStrings } from '@/lib/forms';
import {
  acceptJoinRequestSchema,
  joinRequestSchema,
  reviewJoinRequestSchema,
} from '@/lib/join-requests/schemas';
import {
  type ActionState,
  type AdminPayload,
  fail,
  ok,
  SERVICE_UNAVAILABLE,
  UNEXPECTED_ERROR,
} from '@/lib/result';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';
import { loginUrl } from '@/lib/site-url';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase } from '@/lib/supabase/server';

const RECEIVED = 'استلمنا طلبك. سنراجعه ونتواصل معك على الواتساب أو البريد خلال أيام قليلة.';

/**
 * تقديم طلب انضمام مدرب (عام للزائر بلا حساب). التحقق الكامل في المخطط ثم في دالة القاعدة،
 * ولا يُنشأ أي حساب هنا: القبول قرار الإدارة (acceptJoinRequestAction).
 * حقل `website` مصيدة للروبوتات: ممتلئ = نردّ بنجاح وهمي دون حفظ.
 */
export async function submitJoinRequestAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (formString(formData, 'website').trim() !== '') return ok({ message: RECEIVED });
  if (!(await isFeatureEnabled('trainers.applications_open'))) {
    return fail(FEATURE_CLOSED_MESSAGES['trainers.applications_open']);
  }

  const parsed = joinRequestSchema.safeParse({
    fullName: formString(formData, 'fullName'),
    phone: formString(formData, 'phone'),
    email: formString(formData, 'email'),
    city: formString(formData, 'city'),
    birthDate: formString(formData, 'birthDate'),
    gender: formString(formData, 'gender'),
    degree: formString(formData, 'degree'),
    major: formString(formData, 'major'),
    university: formString(formData, 'university'),
    graduationYear: formString(formData, 'graduationYear'),
    hasExperience: formString(formData, 'hasExperience'),
    experienceYears: formString(formData, 'experienceYears'),
    experienceDescription: formOptional(formData, 'experienceDescription'),
    experienceAgeBands: formStrings(formData, 'experienceAgeBands'),
    domains: formStrings(formData, 'domains'),
    preferredAgeBands: formStrings(formData, 'preferredAgeBands'),
    techSkills: formStrings(formData, 'techSkills'),
    signatureName: formString(formData, 'signatureName'),
    confirmed: formOptional(formData, 'confirmed'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const d = parsed.data;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('submit_join_request', {
    p_full_name: d.fullName,
    p_phone: d.phone,
    p_email: d.email,
    p_city: d.city,
    p_birth_date: d.birthDate,
    p_gender: d.gender ?? '',
    p_degree: d.degree,
    p_major: d.major,
    p_university: d.university,
    p_graduation_year: d.graduationYear,
    p_has_experience: d.hasExperience,
    p_experience_years: d.hasExperience ? Number(d.experienceYears) : 0,
    p_experience_description: d.experienceDescription ?? '',
    p_experience_age_bands: d.experienceAgeBands,
    p_domains: d.domains,
    p_preferred_age_bands: d.preferredAgeBands,
    p_tech_skills: d.techSkills,
    p_signature_name: d.signatureName,
    p_confirmed: true,
  });
  if (error) {
    console.error('submitJoinRequest failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  return ok({ message: RECEIVED });
}

function revalidateAdmin() {
  revalidatePath('/admin/join-requests');
  revalidatePath('/admin/instructors');
  revalidatePath('/admin');
}

/** نقل الطلب إلى «قيد المراجعة» أو رفضه بسبب (يصل ملاحظة داخلية للإدارة). */
export async function reviewJoinRequestAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  await requirePermission('canManageInstructors');
  const parsed = reviewJoinRequestSchema.safeParse({
    requestId: formString(formData, 'requestId'),
    status: formString(formData, 'status'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_review_join_request', {
    p_request: parsed.data.requestId,
    p_status: parsed.data.status,
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });
  if (error) {
    console.error('reviewJoinRequest failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidateAdmin();
  return ok({
    message: parsed.data.status === 'rejected' ? 'رُفض الطلب.' : 'نُقل الطلب إلى قيد المراجعة.',
  });
}

/**
 * قبول الطلب: ينشئ الخادم حساب المدرب ببريد الطلب وسر مؤقت، ثم تحوّله الدالة الذرّية في القاعدة إلى مدرب
 * (حالة «بانتظار التدريب»). عند أي فشل يُحذف الحساب المنشأ ولا يبقى شيء معلّقًا.
 * النتيجة بيانات الدخول مرة واحدة، مع رابط واتساب برسالة جاهزة إلى هاتف المتقدم.
 */
export async function acceptJoinRequestAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  await requirePermission('canManageInstructors');
  if (!(await hasPermission('canManageUsers'))) {
    return fail('قبول المدرب وإنشاء حسابه يحتاج أيضًا صلاحية إدارة المستخدمين.');
  }
  const parsed = acceptJoinRequestSchema.safeParse({
    requestId: formString(formData, 'requestId'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const supabase = await createServerSupabase();
  const admin = createAdminSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  if (!admin) {
    return fail('إنشاء الحسابات من الإدارة يحتاج مفتاح الخادم (service role) في إعدادات Vercel.');
  }

  const { data: req, error: readError } = await supabase
    .from('join_requests')
    .select('id, full_name, email, phone, status')
    .eq('id', parsed.data.requestId)
    .maybeSingle();
  if (readError) {
    console.error('read join request failed', { code: readError.code });
    return fail(UNEXPECTED_ERROR);
  }
  if (!req) return fail('الطلب غير موجود.');
  if (req.status === 'accepted' || req.status === 'rejected') return fail('الطلب محسوم بالفعل.');

  const password = generatePassword();
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: req.email,
    password,
    email_confirm: true,
    user_metadata: { full_name: req.full_name },
  });
  if (createError || !created.user) {
    if (createError?.status === 422) {
      return fail(
        'هذا البريد مسجّل كحساب بالفعل. إن كان صاحبه ولي أمر بلا أبناء فرقّه من صفحة «المدربون» ثم ارفض هذا الطلب.',
      );
    }
    console.error('create applicant account failed', { status: createError?.status });
    return fail(UNEXPECTED_ERROR);
  }

  const { error } = await supabase.rpc('admin_accept_join_request', {
    p_request: req.id,
    p_user: created.user.id,
  });
  if (error) {
    console.error('acceptJoinRequest failed', { code: error.code });
    await admin.auth.admin.deleteUser(created.user.id);
    return fail(dbUserMessage(error));
  }

  const url = await loginUrl();
  revalidateAdmin();
  return ok({
    message: 'قُبل الطلب وأُنشئ حساب المدرب. أرسل له بيانات الدخول عبر واتساب.',
    credentials: {
      identifier: req.email,
      password,
      recipient: {
        name: req.full_name,
        phone: req.phone,
        note: 'تم قبول طلبك للانضمام مدربًا في رائد. ادخل بهذه البيانات لاستكمال الخطوات التالية قبل الاعتماد.',
      },
      ...(url ? { loginUrl: url } : {}),
    },
  });
}

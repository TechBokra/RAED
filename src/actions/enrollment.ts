'use server';

import { randomUUID } from 'node:crypto';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getGatewayAvailability } from '@/data/commerce/finance';
import { hasCurrentConsents } from '@/data/guardian/consents';
import { getRecordingConfig } from '@/data/sessions/recording';
import { isFeatureEnabled } from '@/data/site/feature-flags';
import { requireGuardianAccount } from '@/lib/auth/session';
import { dbFail, dbUserMessage } from '@/lib/db-errors';
import {
  checkReceiptFile,
  createEnrollmentSchema,
  installmentReceiptSchema,
  receiptMethodSchema,
} from '@/lib/enrollment/schemas';
import { formString, parseInput } from '@/lib/forms';
import { isUuid } from '@/lib/ids';
import { CURRENT_CONSENT_VERSION } from '@/lib/legal/consent';
import { log } from '@/lib/log';
import { createCheckoutSession } from '@/lib/payments/xpay-client';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';
import { siteOrigin } from '@/lib/site/origin';
import { createServerSupabase } from '@/lib/supabase/server';

/** إنشاء اشتراك. المبلغ والحالة تفرضهما القاعدة؛ لا نرسل أيًّا منهما. */
export async function createEnrollmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requireGuardianAccount();
  if (!(await isFeatureEnabled('enrollment.open'))) {
    return fail(FEATURE_CLOSED_MESSAGES['enrollment.open']);
  }
  const parsed = parseInput(createEnrollmentSchema, {
    childId: formString(formData, 'childId'),
    planId: formString(formData, 'planId'),
    schemeId: formString(formData, 'schemeId').trim() || undefined,
    day: formString(formData, 'day'),
    time: formString(formData, 'time'),
    discountCode: formString(formData, 'discountCode').trim() || undefined,
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  // الموافقات: مرة لكل نسخة من النصوص. إن تعذّر التحقق نطلبها (لا نفترض الموافقة).
  if ((await hasCurrentConsents()) !== true) {
    if (formString(formData, 'consent') !== 'on') {
      return fail('يلزم الموافقة على الشروط والسياسات للمتابعة.', 'consent');
    }
    const { error: consentError } = await supabase.rpc('record_guardian_consents', {
      p_version: CURRENT_CONSENT_VERSION,
    });
    if (consentError) return dbFail('recordConsents failed', consentError);
  }

  // تسجيل الجلسات: إن كان مفتوحًا يلزم قبول ولي الأمر قبل الاشتراك (يمكنه سحبه لاحقًا من صفحة الاشتراك).
  const recording = await getRecordingConfig();
  if (recording.enabled && formString(formData, 'recordingConsent') !== 'on') {
    return fail('يلزم الموافقة على تسجيل الجلسات للمتابعة.', 'recordingConsent');
  }

  const { data, error } = await supabase
    .from('enrollments')
    .insert({
      guardian_id: profile.id,
      child_id: parsed.data.childId,
      plan_id: parsed.data.planId,
      preferred_slot: { day: parsed.data.day, time: parsed.data.time },
      ...(parsed.data.discountCode ? { discount_code: parsed.data.discountCode } : {}),
      ...(parsed.data.schemeId ? { installment_scheme_id: parsed.data.schemeId } : {}),
    })
    .select('id')
    .single();

  if (error) {
    // 23505: لدى الطفل اشتراك مفتوح في هذه الخطة (فهرس فريد جزئي).
    if (error.code === '23505') return fail('لدى هذا الابن اشتراك مفتوح في هذه الخطة بالفعل.');
    log.error('createEnrollment failed', { code: error.code });
    const message = dbUserMessage(error);
    return fail(message, message.includes('كود الخصم') ? 'discountCode' : undefined);
  }

  if (recording.enabled) {
    // فشل تسجيل الموافقة لا يُفشل الاشتراك: تبقى الجلسات بلا تسجيل ويمنحها الولي من صفحة الاشتراك.
    const { error: consentError } = await supabase.rpc('set_recording_consent', {
      p_enrollment: data.id,
      p_grant: true,
    });
    if (consentError) log.error('set_recording_consent failed', { code: consentError.code });
  }

  revalidatePath('/account');
  redirect(`/account/enrollments/${data.id}`);
}

/** منح موافقة تسجيل الجلسات أو سحبها لاشتراك. القاعدة تتحقق أن المنفِّذ ولي الاشتراك وأن الإعداد مفتوح للمنح. */
export async function setRecordingConsentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireGuardianAccount();
  const enrollmentId = formString(formData, 'enrollmentId');
  const grant = formString(formData, 'grant');
  if (!isUuid(enrollmentId) || (grant !== 'true' && grant !== 'false')) {
    return fail('طلب غير صالح.');
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('set_recording_consent', {
    p_enrollment: enrollmentId,
    p_grant: grant === 'true',
  });
  if (error) return dbFail('setRecordingConsent failed', error);
  revalidatePath(`/account/enrollments/${enrollmentId}`);
  return ok({
    message:
      grant === 'true'
        ? 'سُجّلت موافقتك على تسجيل الجلسات.'
        : 'سُحبت موافقتك. لن تُسجَّل جلسات هذا الاشتراك بعد الآن.',
  });
}

/** رفع إيصال الدفع: الملف في مجلد الولي (سياسة التخزين تفرض ذلك) ثم تسليمه عبر دالة القاعدة. */
export async function submitReceiptAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requireGuardianAccount();
  const parsed = parseInput(receiptMethodSchema, {
    enrollmentId: formString(formData, 'enrollmentId'),
    method: formString(formData, 'method'),
  });
  if (!parsed.success) return parsed;

  const raw = formData.get('receipt');
  const file = raw instanceof File ? raw : null;
  const checked = checkReceiptFile(file);
  if (!checked.ok || !file)
    return fail(checked.ok ? 'اختر صورة الإيصال' : checked.error, 'receipt');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const path = `${profile.id}/${parsed.data.enrollmentId}/${randomUUID()}.${checked.ok ? checked.ext : 'bin'}`;
  const upload = await supabase.storage
    .from('receipts')
    .upload(path, file, { contentType: file.type, upsert: false });
  if (upload.error) {
    log.error('receipt upload failed');
    return fail('تعذّر رفع الملف. حاول مرة أخرى.');
  }

  const { error } = await supabase.rpc('submit_payment_receipt', {
    p_enrollment: parsed.data.enrollmentId,
    p_method: parsed.data.method,
    p_path: path,
  });
  if (error) return dbFail('submitReceipt failed', error);

  revalidatePath(`/account/enrollments/${parsed.data.enrollmentId}`);
  revalidatePath('/account');
  return ok({ message: 'وصلنا الإيصال. سنراجعه ونؤكد اشتراكك قريبًا.' });
}

/** إيصال قسط لاحق (القسط الأول يمر بإيصال الاشتراك). نفس مسار الرفع والتحقق، ودالة قاعدة مستقلة. */
export async function submitInstallmentReceiptAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requireGuardianAccount();
  const parsed = parseInput(installmentReceiptSchema, {
    installmentId: formString(formData, 'installmentId'),
    method: formString(formData, 'method'),
  });
  if (!parsed.success) return parsed;

  const raw = formData.get('receipt');
  const file = raw instanceof File ? raw : null;
  const checked = checkReceiptFile(file);
  if (!checked.ok || !file)
    return fail(checked.ok ? 'اختر صورة الإيصال' : checked.error, 'receipt');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  // مسار الملف يحمل رقم الاشتراك (سياسة التخزين ودالة القاعدة تفرضانه)؛ نقرؤه بجلسة الولي (RLS).
  const { data: inst, error: instError } = await supabase
    .from('enrollment_installments')
    .select('enrollment_id')
    .eq('id', parsed.data.installmentId)
    .maybeSingle();
  if (instError || !inst) return fail('القسط غير موجود.');

  const path = `${profile.id}/${inst.enrollment_id}/${randomUUID()}.${checked.ext}`;
  const upload = await supabase.storage
    .from('receipts')
    .upload(path, file, { contentType: file.type, upsert: false });
  if (upload.error) {
    log.error('installment receipt upload failed');
    return fail('تعذّر رفع الملف. حاول مرة أخرى.');
  }

  const { error } = await supabase.rpc('submit_installment_receipt', {
    p_installment: parsed.data.installmentId,
    p_method: parsed.data.method,
    p_path: path,
  });
  if (error) return dbFail('submitInstallmentReceipt failed', error);

  revalidatePath(`/account/enrollments/${inst.enrollment_id}`);
  return ok({ message: 'وصلنا الإيصال. سنراجعه ونؤكد القسط قريبًا.' });
}

/**
 * الدفع ببوابة XPay لقسط (مغلق ما لم تُفعَّل البوابة من اللوحة وتتوفر المفاتيح).
 * التأكيد الفعلي يأتي من الويبهوك فقط؛ صفحة العودة تقول «نؤكد دفعتك» ولا تعلّم شيئًا مدفوعًا.
 */
export async function startGatewayPaymentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireGuardianAccount();
  const installmentId = formString(formData, 'installmentId');
  if (!/^[0-9a-f-]{36}$/i.test(installmentId)) return fail('قسط غير صالح.');

  const gateway = await getGatewayAvailability();
  if (!gateway.available) return fail('الدفع الإلكتروني غير متاح حاليًا. ادفع بالتحويل.');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { data: inst } = await supabase
    .from('enrollment_installments')
    .select(
      'id, seq, amount, status, enrollment_id, enrollments!inner(status, program_plans(name))',
    )
    .eq('id', installmentId)
    .maybeSingle();
  const enrollmentStatus = inst?.enrollments?.status;
  const payable =
    inst?.status === 'pending' &&
    (inst.seq === 1
      ? enrollmentStatus === 'pending_payment'
      : enrollmentStatus === 'active' || enrollmentStatus === 'paused');
  if (!inst || !payable) return fail('لا يمكن دفع هذا القسط الآن.');

  const origin = await siteOrigin();
  if (!origin) return fail(SERVICE_UNAVAILABLE);
  const back = `${origin}/account/enrollments/${inst.enrollment_id}`;
  const session = await createCheckoutSession({
    installmentId: inst.id,
    amount: Number(inst.amount),
    description: `اشتراك رائد · ${inst.enrollments?.program_plans?.name ?? ''} · دفعة ${inst.seq}`,
    methods: gateway.methods,
    successUrl: `${back}?paid=1`,
    cancelUrl: back,
  });
  if (!session.ok) return fail(session.error);
  redirect(session.url);
}

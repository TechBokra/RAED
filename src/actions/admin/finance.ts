'use server';

import { revalidatePath } from 'next/cache';

import { requirePermission } from '@/lib/auth/session';
import { dbFail } from '@/lib/db-errors';
import {
  COSTS_KEY,
  costsFormSchema,
  INSTALLMENTS_KEY,
  installmentsFormSchema,
  PAYMENTS_KEY,
  paymentsFormSchema,
  schemeActiveSchema,
  schemeFormSchema,
} from '@/lib/finance/model';
import { formOptional, formString, parseInput } from '@/lib/forms';
import { log } from '@/lib/log';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE, UNEXPECTED_ERROR } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

const PAGES = ['/admin/finance', '/admin/plans', '/admin/kpis'] as const;

function refresh() {
  for (const p of PAGES) revalidatePath(p);
}

/** يحفظ إعدادًا ماليًا عبر دالة القاعدة (تتحقق من الصلاحية والقيم وتسجل في التدقيق). */
async function saveSetting(
  key: string,
  value: Record<string, unknown>,
  message: string,
): Promise<ActionState> {
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_set_finance_setting', {
    p_key: key,
    p_value: value as never,
  });
  if (error) return dbFail(`saveFinanceSetting ${key} failed`, error);
  refresh();
  return ok({ message });
}

/** الأقساط: فتح/غلق التقسيط، مهلة التأخير، التذكير، الإيقاف التلقائي. */
export async function saveInstallmentsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageSettings');
  const parsed = parseInput(installmentsFormSchema, {
    enabled: formString(formData, 'enabled'),
    graceDays: formString(formData, 'graceDays'),
    remindDaysBefore: formString(formData, 'remindDaysBefore'),
    autoPause: formString(formData, 'autoPause'),
  });
  if (!parsed.success) return parsed;
  return saveSetting(INSTALLMENTS_KEY, parsed.data, 'حُفظت إعدادات الأقساط.');
}

/** أجر المدرب والمشرف للجلسة (خاص بالإداريين؛ لا يظهر لولي الأمر ولا للزائر). */
export async function saveCostsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageSettings');
  const parsed = parseInput(costsFormSchema, {
    trainerSessionRate: formString(formData, 'trainerSessionRate'),
    supervisorSessionRate: formString(formData, 'supervisorSessionRate'),
  });
  if (!parsed.success) return parsed;
  return saveSetting(COSTS_KEY, parsed.data, 'حُفظت قيم الأجر والتكلفة.');
}

/** مزوّد الدفع وطرق البوابة. الضبط هنا لا يفعّل الربط وحده؛ يلزم أيضًا مفاتيح XPay في البيئة. */
export async function savePaymentsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageSettings');
  const parsed = parseInput(paymentsFormSchema, {
    provider: formString(formData, 'provider'),
    methods: formData.getAll('methods').map(String),
  });
  if (!parsed.success) return parsed;
  if (parsed.data.provider === 'xpay' && parsed.data.methods.length === 0) {
    return fail('اختر طريقة دفع واحدة على الأقل للبوابة.', 'methods');
  }
  return saveSetting(PAYMENTS_KEY, parsed.data, 'حُفظت إعدادات بوابة الدفع.');
}

/** نموذج تقسيط جديد (النسب لا تُعدَّل بعد الإنشاء: أوقفه وأنشئ غيره، فلا يتغير اشتراك قائم). */
export async function createSchemeAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requirePermission('canManageSettings');
  const parsed = parseInput(schemeFormSchema, {
    name: formString(formData, 'name'),
    percents: formString(formData, 'percents'),
    intervalDays: formString(formData, 'intervalDays'),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.from('installment_schemes').insert({
    name: parsed.data.name,
    percents: parsed.data.percents,
    interval_days: parsed.data.intervalDays,
    created_by: profile.id,
  });
  if (error) return dbFail('createScheme failed', error);
  refresh();
  return ok({ message: `أُضيف النموذج «${parsed.data.name}».` });
}

export async function setSchemeActiveAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageSettings');
  const parsed = parseInput(schemeActiveSchema, {
    id: formOptional(formData, 'id'),
    active: formOptional(formData, 'active'),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { data, error } = await supabase
    .from('installment_schemes')
    .update({ is_active: parsed.data.active })
    .eq('id', parsed.data.id)
    .select('id');
  if (error) {
    log.error('setSchemeActive failed', { code: error.code });
    return fail(UNEXPECTED_ERROR);
  }
  if (data.length === 0) return fail('النموذج غير موجود.');
  refresh();
  return ok({ message: parsed.data.active ? 'فُعّل النموذج.' : 'أُوقف النموذج.' });
}

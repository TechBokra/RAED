'use server';

import { revalidatePath } from 'next/cache';

import { requirePermission } from '@/lib/auth/session';
import { badgeFormSchema, buildBadgeRule, newBadgeCode } from '@/lib/badges/badges';
import { dbFail } from '@/lib/db-errors';
import { formOptional, formString, parseInput } from '@/lib/forms';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

function revalidateBadges() {
  revalidatePath('/admin/badges');
  revalidatePath('/student');
}

/**
 * يضيف شارة (تبدأ مفعّلة) أو يعدّل شارة قائمة. رمز الشارة لا يتغير بعد إنشائها.
 * تعديل القاعدة لا يسحب شارات نالها الأطفال بالفعل، ويسري على من لم ينلها بعد.
 */
export async function saveBadgeAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const parsed = parseInput(badgeFormSchema, {
    id: formOptional(formData, 'id'),
    name: formString(formData, 'name'),
    description: formString(formData, 'description'),
    ruleType: formString(formData, 'ruleType'),
    domain: formString(formData, 'domain'),
    season: formString(formData, 'season'),
    count: formString(formData, 'count'),
  });
  if (!parsed.success) return parsed;
  const { id, name, description, ruleType, domain, season, count } = parsed.data;
  const rule = buildBadgeRule({ ruleType, domain, season, count });

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = id
    ? await supabase.from('badges').update({ name, description, rule }).eq('id', id)
    : await supabase.from('badges').insert({ code: newBadgeCode(), name, description, rule });
  if (error) return dbFail('saveBadge failed', error);
  revalidateBadges();
  return ok({ message: id ? 'حُفظ التعديل.' : 'أُضيفت الشارة وهي مفعّلة الآن.' });
}

/** تفعيل الشارة أو إيقافها (الموقوفة لا تُمنح لأحد جديد، ويحتفظ بها من نالها). */
export async function setBadgeActiveAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const id = formString(formData, 'id');
  const active = formString(formData, 'active') === 'true';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail('شارة غير صالحة.');
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.from('badges').update({ is_active: active }).eq('id', id);
  if (error) return dbFail('setBadgeActive failed', error);
  revalidateBadges();
  return ok({ message: active ? 'الشارة مفعّلة.' : 'الشارة موقوفة: لن تُمنح لأحد جديد.' });
}

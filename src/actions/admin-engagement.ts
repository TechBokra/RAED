'use server';

import { revalidatePath } from 'next/cache';

import { requirePermission } from '@/lib/auth/session';
import { dbFail } from '@/lib/db-errors';
import {
  engagementConfigFormSchema,
  parseLevelsText,
  phraseFormSchema,
  pointsRuleFormSchema,
} from '@/lib/engagement/engagement';
import { formOptional, formString, parseInput } from '@/lib/forms';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

function revalidateEngagement() {
  revalidatePath('/admin/engagement');
  revalidatePath('/student');
}

/** الهدف الأسبوعي ومهلة الإجابة والمستويات. القاعدة تتحقق من المدى وتدقّق الحفظ. */
export async function saveEngagementConfigAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageSettings');
  const parsed = parseInput(engagementConfigFormSchema, {
    weeklyGoal: formString(formData, 'weeklyGoal'),
    windowDays: formString(formData, 'windowDays'),
    levels: formString(formData, 'levels'),
  });
  if (!parsed.success) return parsed;
  const levels = parseLevelsText(parsed.data.levels);
  if (!levels.ok) return fail(levels.error, 'levels');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_set_engagement_config', {
    p_value: {
      weeklyGoal: parsed.data.weeklyGoal,
      windowDays: parsed.data.windowDays,
      levels: levels.levels,
    },
  });
  if (error) return dbFail('saveEngagementConfig failed', error);
  revalidateEngagement();
  return ok({ message: 'حُفظت إعدادات رحلة الأسبوع.' });
}

/** نقاط قاعدة واحدة وتفعيلها. القاعدة تتحقق (0–500) وتدقّق. */
export async function savePointsRuleAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageSettings');
  const parsed = parseInput(pointsRuleFormSchema, {
    key: formString(formData, 'key'),
    points: formString(formData, 'points'),
    active: formOptional(formData, 'active'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_set_points_rule', {
    p_key: parsed.data.key,
    p_points: parsed.data.points,
    p_active: parsed.data.active,
  });
  if (error) return dbFail('savePointsRule failed', error);
  revalidateEngagement();
  return ok({ message: 'حُفظت القاعدة.' });
}

/** عبارة مرشد جديدة (ثابتة، يختار التطبيق بينها بقاعدة). */
export async function addPhraseAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const parsed = parseInput(phraseFormSchema, {
    context: formString(formData, 'context'),
    body: formString(formData, 'body'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.from('guide_phrases').insert(parsed.data);
  if (error) return dbFail('addPhrase failed', error);
  revalidateEngagement();
  return ok({ message: 'أُضيفت العبارة.' });
}

/** تفعيل عبارة أو إيقافها. */
export async function setPhraseActiveAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const id = formString(formData, 'id');
  const active = formString(formData, 'active') === 'true';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail('عبارة غير صالحة.');
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.from('guide_phrases').update({ is_active: active }).eq('id', id);
  if (error) return dbFail('setPhraseActive failed', error);
  revalidateEngagement();
  return ok({ message: active ? 'العبارة مفعّلة.' : 'العبارة موقوفة.' });
}

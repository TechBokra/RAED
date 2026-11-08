'use server';

import { revalidatePath } from 'next/cache';

import { requirePermission } from '@/lib/auth/session';
import { dbFail } from '@/lib/db-errors';
import {
  activeToggleSchema,
  engagementConfigFormSchema,
  engagementItemDeleteSchema,
  engagementItemFormSchema,
  parseLevelsText,
  phraseFormSchema,
  pointsRuleFormSchema,
} from '@/lib/engagement/engagement';
import { seasonFormSchema } from '@/lib/engagement/seasons';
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
    guideName: formString(formData, 'guideName'),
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
      guideName: parsed.data.guideName,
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
    ageBand: formString(formData, 'ageBand'),
    body: formString(formData, 'body'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.from('guide_phrases').insert({
    context: parsed.data.context,
    body: parsed.data.body,
    age_band: parsed.data.ageBand,
  });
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
  const parsed = parseInput(activeToggleSchema, {
    id: formString(formData, 'id'),
    active: formString(formData, 'active'),
  });
  if (!parsed.success) return parsed;
  const { id, active } = parsed.data;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.from('guide_phrases').update({ is_active: active }).eq('id', id);
  if (error) return dbFail('setPhraseActive failed', error);
  revalidateEngagement();
  return ok({ message: active ? 'العبارة مفعّلة.' : 'العبارة موقوفة.' });
}

/** نص بديل لمهمة جلسة أو تمهيدها (إضافة أو تعديل)، مسودة أو منشورًا. RLS تفرض صلاحية المحتوى. */
export async function saveEngagementItemAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requirePermission('canManageContent');
  const parsed = parseInput(engagementItemFormSchema, {
    programSessionId: formString(formData, 'programSessionId'),
    kind: formString(formData, 'kind'),
    body: formString(formData, 'body'),
    status: formString(formData, 'status'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.from('engagement_items').upsert(
    {
      program_session_id: parsed.data.programSessionId,
      kind: parsed.data.kind,
      body: parsed.data.body,
      status: parsed.data.status,
      created_by: profile.id,
    },
    { onConflict: 'kind,program_session_id' },
  );
  if (error) return dbFail('saveEngagementItem failed', error);
  revalidatePath('/admin/engagement/texts');
  return ok({
    message: parsed.data.status === 'published' ? 'حُفظ ونُشر.' : 'حُفظ كمسودة (لا يظهر للطفل).',
  });
}

/** حذف النص البديل فيعود الطفل إلى نص المنهج. */
export async function deleteEngagementItemAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const parsed = parseInput(engagementItemDeleteSchema, { id: formString(formData, 'id') });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.from('engagement_items').delete().eq('id', parsed.data.id);
  if (error) return dbFail('deleteEngagementItem failed', error);
  revalidatePath('/admin/engagement/texts');
  return ok({ message: 'حُذف النص البديل؛ سيُستعمل نص المنهج.' });
}

/** موسم جديد أو تعديل موسم (الاسم والتاريخان والرسالة). القاعدة تتحقق من المدى (حتى 120 يومًا) ولا يُحذف الموسم بل يُوقَف. */
export async function saveSeasonAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requirePermission('canManageContent');
  const parsed = parseInput(seasonFormSchema, {
    id: formOptional(formData, 'id'),
    name: formString(formData, 'name'),
    startsOn: formString(formData, 'startsOn'),
    endsOn: formString(formData, 'endsOn'),
    message: formString(formData, 'message'),
  });
  if (!parsed.success) return parsed;
  const { id, name, startsOn, endsOn, message } = parsed.data;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const row = { name, starts_on: startsOn, ends_on: endsOn, message };
  const { error } = id
    ? await supabase.from('seasons').update(row).eq('id', id)
    : await supabase.from('seasons').insert({ ...row, created_by: profile.id });
  if (error) return dbFail('saveSeason failed', error);
  revalidatePath('/admin/engagement/seasons');
  revalidatePath('/admin/badges');
  revalidatePath('/student');
  return ok({ message: id ? 'حُفظ التعديل.' : 'أُضيف الموسم وهو مفعّل.' });
}

/** إيقاف الموسم (يختفي من بطاقة الطفل) أو إعادة تفعيله. الشارات التي نالها الأطفال تبقى. */
export async function setSeasonActiveAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const parsed = parseInput(activeToggleSchema, {
    id: formString(formData, 'id'),
    active: formString(formData, 'active'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase
    .from('seasons')
    .update({ is_active: parsed.data.active })
    .eq('id', parsed.data.id);
  if (error) return dbFail('setSeasonActive failed', error);
  revalidatePath('/admin/engagement/seasons');
  revalidatePath('/student');
  return ok({ message: parsed.data.active ? 'فُعّل الموسم.' : 'أُوقف الموسم.' });
}

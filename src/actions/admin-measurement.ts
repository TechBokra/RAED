'use server';

import { revalidatePath } from 'next/cache';

import { requirePermission } from '@/lib/auth/session';
import { dbFail } from '@/lib/db-errors';
import { formString, parseInput } from '@/lib/forms';
import {
  addItemsSchema,
  approveGroupSchema,
  deleteItemSchema,
  reviewSchema,
  setEnabledSchema,
  thresholdSchema,
  updateItemSchema,
} from '@/lib/measurement/schemas';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

const PAGE = '/admin/measurement';

/** فتح القياس أو إغلاقه (المالك وحده: صلاحية الإعدادات). مغلق افتراضيًا. */
export async function setMeasurementEnabledAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageSettings');
  const parsed = parseInput(setEnabledSchema, { enabled: formString(formData, 'enabled') });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_set_measurement_enabled', {
    p_enabled: parsed.data.enabled,
  });
  if (error) return dbFail('setMeasurementEnabled failed', error);
  revalidatePath(PAGE);
  return ok({ message: parsed.data.enabled ? 'فُتح القياس.' : 'أُغلق القياس.' });
}

/** إضافة بنود جماعية (بند في كل سطر) كمسودات لمجموعة محددة. */
export async function addMeasurementItemsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const parsed = parseInput(addItemsSchema, {
    domain: formString(formData, 'domain'),
    ageBand: formString(formData, 'ageBand'),
    source: formString(formData, 'source'),
    form: formString(formData, 'form'),
    text: formString(formData, 'text'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const d = parsed.data;
  const { data, error } = await supabase.rpc('admin_add_measurement_items', {
    p_domain: d.domain,
    p_age: d.ageBand,
    p_source: d.source,
    p_form: d.form,
    p_items: d.items,
  });
  if (error) return dbFail('addMeasurementItems failed', error);
  revalidatePath(PAGE);
  return ok({ message: `أُضيف ${data} بندًا كمسودة. راجعها ثم اعتمد المجموعة.` });
}

/** اعتماد كل مسودات المجموعة (بعد الاعتماد لا يُعدَّل البند لئلا تتغير مقارنة القياسات). */
export async function approveMeasurementGroupAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const parsed = parseInput(approveGroupSchema, {
    domain: formString(formData, 'domain'),
    ageBand: formString(formData, 'ageBand'),
    source: formString(formData, 'source'),
    form: formString(formData, 'form'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const d = parsed.data;
  const { data, error } = await supabase.rpc('admin_approve_measurement_items', {
    p_domain: d.domain,
    p_age: d.ageBand,
    p_source: d.source,
    p_form: d.form,
  });
  if (error) return dbFail('approveMeasurementGroup failed', error);
  revalidatePath(PAGE);
  return ok({
    message: data > 0 ? `اعتُمد ${data} بندًا.` : 'لا مسودات للاعتماد في هذه المجموعة.',
  });
}

export async function updateMeasurementItemAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const parsed = parseInput(updateItemSchema, {
    itemId: formString(formData, 'itemId'),
    body: formString(formData, 'body'),
    reverse: formString(formData, 'reverse') || 'false',
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_update_measurement_item', {
    p_id: parsed.data.itemId,
    p_body: parsed.data.body,
    p_reverse: parsed.data.reverse,
  });
  if (error) return dbFail('updateMeasurementItem failed', error);
  revalidatePath(PAGE);
  return ok({ message: 'حُفظ البند.' });
}

export async function deleteMeasurementItemAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const parsed = parseInput(deleteItemSchema, { itemId: formString(formData, 'itemId') });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_delete_measurement_item', {
    p_id: parsed.data.itemId,
  });
  if (error) return dbFail('deleteMeasurementItem failed', error);
  revalidatePath(PAGE);
  return ok({ message: 'حُذف البند.' });
}

/** عتبتا المستويات لمحور وفئة: تحت الأولى «في البداية»، وبين العتبتين «في تقدّم»، وفوق الثانية «متمكّن». */
export async function saveMeasurementThresholdAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const parsed = parseInput(thresholdSchema, {
    domain: formString(formData, 'domain'),
    ageBand: formString(formData, 'ageBand'),
    low: formString(formData, 'low'),
    high: formString(formData, 'high'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const d = parsed.data;
  const { error } = await supabase.rpc('admin_set_measurement_threshold', {
    p_domain: d.domain,
    p_age: d.ageBand,
    p_low: d.low,
    p_high: d.high,
  });
  if (error) return dbFail('saveMeasurementThreshold failed', error);
  revalidatePath(PAGE);
  return ok({ message: 'حُفظت العتبتان.' });
}

/** مراجعة الجودة لنتيجة نقطة: بعدها فقط تظهر المستويات لولي الأمر. */
export async function reviewMeasurementAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canReviewQuality');
  const parsed = parseInput(reviewSchema, {
    enrollmentId: formString(formData, 'enrollmentId'),
    point: formString(formData, 'point'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_review_measurement', {
    p_enrollment: parsed.data.enrollmentId,
    p_point: parsed.data.point,
  });
  if (error) return dbFail('reviewMeasurement failed', error);
  revalidatePath(PAGE);
  return ok({ message: 'اعتُمدت النتيجة وستظهر لولي الأمر.' });
}

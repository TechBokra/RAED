'use server';

import { revalidatePath } from 'next/cache';

import { firstIssue } from '@/lib/auth/schemas';
import { requireGuardianAccount, requirePermission } from '@/lib/auth/session';
import { getOfferingsBundle, missingOfferings } from '@/lib/content/offerings-bundle';
import { dbUserMessage } from '@/lib/db-errors';
import { formOptional, formString } from '@/lib/forms';
import {
  expressInterestSchema,
  setInterestStatusSchema,
  setOfferingStatusSchema,
} from '@/lib/offerings/schemas';
import { invalidatePublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { type ActionState, type AdminPayload, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

const CHUNK = 30;

function revalidateOfferings() {
  invalidatePublic(PUBLIC_TAGS.offerings);
  revalidatePath('/workshops');
  revalidatePath('/admin/offerings');
  revalidatePath('/admin');
}

/** ولي الأمر يسجّل اهتمامه بعرض منشور؛ لا دفع ولا حجز، والإدارة تتواصل معه. */
export async function expressInterestAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireGuardianAccount();
  const parsed = expressInterestSchema.safeParse({
    offeringId: formString(formData, 'offeringId'),
    childId: formOptional(formData, 'childId'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('express_offering_interest', {
    p_offering: parsed.data.offeringId,
    ...(parsed.data.childId ? { p_child: parsed.data.childId } : {}),
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });
  if (error) {
    console.error('expressInterest failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath('/admin/offerings');
  return ok({ message: 'سجّلنا اهتمامك. سنتواصل معك قريبًا.' });
}

/** نشر عرض للجمهور أو إرجاعه لمسودة (يُسجَّل في سجل القرارات). */
export async function setOfferingStatusAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  await requirePermission('canManageContent');
  const parsed = setOfferingStatusSchema.safeParse({
    offeringId: formString(formData, 'offeringId'),
    status: formString(formData, 'status'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { data, error } = await supabase
    .from('offerings')
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.offeringId)
    .select('id');
  if (error) {
    console.error('setOfferingStatus failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  if (data.length === 0) return fail('العرض غير موجود أو لا تملك صلاحية تعديله.');
  revalidateOfferings();
  return ok({ message: parsed.data.status === 'published' ? 'نُشر العرض.' : 'أُرجع إلى مسودة.' });
}

/** يستورد الناقص من حزمة الكتالوج كمسودات؛ لا ينشر شيئًا ولا يمسّ ما عدّلته الإدارة. */
export async function importOfferingsAction(
  _prev: ActionState<AdminPayload>,
  _formData: FormData,
): Promise<ActionState<AdminPayload>> {
  await requirePermission('canManageContent');
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const existing = await supabase.from('offerings').select('slug');
  if (existing.error) {
    console.error('importOfferings: read failed', { code: existing.error.code });
    return fail(dbUserMessage(existing.error));
  }
  const todo = missingOfferings(getOfferingsBundle(), new Set(existing.data.map((o) => o.slug)));
  if (todo.length === 0) return ok({ message: 'الكتالوج مكتمل في القاعدة؛ لا شيء ناقص.' });

  for (let i = 0; i < todo.length; i += CHUNK) {
    const rows = todo.slice(i, i + CHUNK).map((o) => ({
      slug: o.slug,
      kind: o.kind,
      title: o.title,
      domain: o.domain,
      category: o.category,
      age_min: o.ageMin,
      age_max: o.ageMax,
      audience: o.audience,
      goal: o.goal,
      description: o.description,
      topics: o.topics,
      activities: o.activities,
      duration_note: o.durationNote,
      price_note: o.priceNote,
      notes: o.notes,
      source: o.source,
      status: 'draft',
      sort_order: o.sortOrder,
    }));
    const { error } = await supabase
      .from('offerings')
      .upsert(rows, { onConflict: 'slug', ignoreDuplicates: true });
    if (error) {
      console.error('importOfferings: insert failed', { code: error.code });
      return fail(dbUserMessage(error));
    }
  }
  revalidateOfferings();
  return ok({ message: `أُضيف ${todo.length} عنصرًا كمسودات. انشر منها ما تريد.` });
}

/** معالجة اهتمام: تم التواصل، أو إغلاق. */
export async function setInterestStatusAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  await requirePermission('canManageUsers');
  const parsed = setInterestStatusSchema.safeParse({
    interestId: formString(formData, 'interestId'),
    status: formString(formData, 'status'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_set_interest_status', {
    p_interest: parsed.data.interestId,
    p_status: parsed.data.status,
  });
  if (error) {
    console.error('setInterestStatus failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidateOfferings();
  return ok({ message: parsed.data.status === 'closed' ? 'أُغلق الطلب.' : 'سُجّل التواصل.' });
}

'use server';

import { revalidatePath } from 'next/cache';

import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission } from '@/lib/auth/session';
import { dbUserMessage } from '@/lib/db-errors';
import { formOptional, formString } from '@/lib/forms';
import { invalidatePublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { faqFormSchema, newFaqSlug } from '@/lib/site/faq';
import { createServerSupabase } from '@/lib/supabase/server';

function revalidateFaq() {
  invalidatePublic(PUBLIC_TAGS.faq);
  revalidatePath('/faq');
  revalidatePath('/admin/faq');
  revalidatePath('/admin/site');
}

/** يضيف سؤالًا (يبدأ منشورًا) أو يعدّل سؤالًا قائمًا. */
export async function saveFaqAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requirePermission('canManageContent');
  const parsed = faqFormSchema.safeParse({
    id: formOptional(formData, 'id'),
    category: formString(formData, 'category'),
    question: formString(formData, 'question'),
    answer: formString(formData, 'answer'),
    points: formString(formData, 'points'),
    sortOrder: formString(formData, 'sortOrder') || '0',
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const { id, category, question, answer, points, sortOrder } = parsed.data;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = id
    ? await supabase
        .from('faq_items')
        .update({ category, question, answer, points, sort_order: sortOrder })
        .eq('id', id)
    : await supabase
        .from('faq_items')
        .insert({ slug: newFaqSlug(), category, question, answer, points, sort_order: sortOrder });
  if (error) {
    console.error('saveFaq failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidateFaq();
  return ok({ message: id ? 'حُفظ التعديل.' : 'أُضيف السؤال وهو منشور الآن.' });
}

/** نشر السؤال أو إخفاؤه. */
export async function setFaqPublishedAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const id = formString(formData, 'id');
  const publish = formString(formData, 'publish') === 'true';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail('سؤال غير صالح.');
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.from('faq_items').update({ is_published: publish }).eq('id', id);
  if (error) {
    console.error('setFaqPublished failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidateFaq();
  return ok({ message: publish ? 'السؤال منشور.' : 'السؤال مخفي عن الزوار.' });
}

export async function deleteFaqAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const id = formString(formData, 'id');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail('سؤال غير صالح.');
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.from('faq_items').delete().eq('id', id);
  if (error) {
    console.error('deleteFaq failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidateFaq();
  return ok({ message: 'حُذف السؤال.' });
}

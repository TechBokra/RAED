'use server';

import { revalidatePath } from 'next/cache';
import { draftMode } from 'next/headers';
import { redirect } from 'next/navigation';

import { requirePermission } from '@/lib/auth/session';
import { dbFail } from '@/lib/db-errors';
import { formString, parseInput } from '@/lib/forms';
import { invalidatePublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { type ActionState, type AdminPayload, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import {
  PAGE_PATHS,
  previewPageSchema,
  saveSiteTextSchema,
  siteTextVersionSchema,
} from '@/lib/site-texts/admin';
import { slotByKey } from '@/lib/site-texts/slots';
import { normalizeText, textProblem } from '@/lib/site-texts/validate';
import { createServerSupabase } from '@/lib/supabase/server';

function refresh(page: string) {
  invalidatePublic(PUBLIC_TAGS.siteTexts);
  revalidatePath('/admin/site-texts');
  revalidatePath(`/admin/site-texts/${page}`);
}

/**
 * حفظ نص موضع واحد: النص المعدَّل ونشره. غير المنشور لا يراه الزوار (يظهر في المعاينة فقط)،
 * والنشر قرار صريح بخانة «منشور». كل حفظ يُسجَّل نسخةً بمحفّز القاعدة (الرجوع إليه ممكن).
 */
export async function saveSiteTextAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  const profile = await requirePermission('canManageContent');
  const parsed = parseInput(saveSiteTextSchema, {
    key: formString(formData, 'key'),
    value: formString(formData, 'value'),
    active: formData.get('active') === 'on',
  });
  if (!parsed.success) return parsed;
  const slot = slotByKey(parsed.data.key);
  if (!slot) return fail('موضع غير معروف', 'key');

  const text = normalizeText(slot, parsed.data.value);
  const problem = textProblem(slot, text);
  if (problem) return fail(problem, 'value');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.from('site_texts').upsert(
    {
      key: slot.key,
      value: text,
      is_active: parsed.data.active,
      updated_by: profile.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key' },
  );
  if (error) return dbFail('saveSiteText failed', error);
  refresh(slot.page);
  return ok({
    message: parsed.data.active
      ? 'حُفظ النص ونُشر في الموقع.'
      : 'حُفظ النص غير منشور (يظهر في المعاينة فقط).',
  });
}

/** استرجاع نص نسخة سابقة: يُعاد النص فقط ويبقى حال النشر كما هو (لا نشر تلقائي لنص مُسترجع). */
export async function restoreSiteTextVersionAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  const profile = await requirePermission('canManageContent');
  const parsed = parseInput(siteTextVersionSchema, {
    key: formString(formData, 'key'),
    versionId: formString(formData, 'versionId'),
  });
  if (!parsed.success) return parsed;
  const slot = slotByKey(parsed.data.key);
  if (!slot) return fail('موضع غير معروف', 'key');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { data: version, error: readError } = await supabase
    .from('site_text_versions')
    .select('value')
    .eq('id', parsed.data.versionId)
    .eq('key', slot.key)
    .maybeSingle();
  if (readError) return dbFail('restoreSiteTextVersion read failed', readError);
  if (!version) return fail('النسخة غير موجودة');

  // قد تتغير حدود الموضع بعد كتابة النسخة؛ لا نُعيد ما لم يعد مقبولًا.
  const problem = textProblem(slot, normalizeText(slot, version.value));
  if (problem) return fail(`لا يمكن استرجاع هذه النسخة: ${problem}`);

  const { data: rows, error } = await supabase
    .from('site_texts')
    .update({ value: version.value, updated_by: profile.id, updated_at: new Date().toISOString() })
    .eq('key', slot.key)
    .select('key');
  if (error) return dbFail('restoreSiteTextVersion failed', error);
  if (rows.length === 0) return fail('تعذّر الاسترجاع: لا نص معدَّل لهذا الموضع');
  refresh(slot.page);
  return ok({ message: 'استُرجع نص النسخة. راجعه ثم انشره إن لزم.' });
}

/** يفتح الصفحة العامة بنصوصها المسودة (غير المنشورة أيضًا) لمن له صلاحية المحتوى فقط. */
export async function startSitePreviewAction(formData: FormData): Promise<void> {
  await requirePermission('canManageContent');
  const parsed = previewPageSchema.safeParse({ page: formString(formData, 'page') });
  const path = parsed.success ? (PAGE_PATHS[parsed.data.page] ?? '/') : '/';
  (await draftMode()).enable();
  redirect(path);
}

/** ينهي وضع المعاينة ويعود لشاشة نصوص الموقع. */
export async function exitSitePreviewAction(): Promise<void> {
  (await draftMode()).disable();
  redirect('/admin/site-texts');
}

'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { applyPlans, type KindResult } from '@/data/content-import/content-import-apply';
import { planUpload, type StoredSheet, summarize } from '@/data/content-import/content-import-plan';
import { requirePermission } from '@/lib/auth/session';
import { kindById } from '@/lib/content-import/registry';
import { readUpload } from '@/lib/content-import/workbook';
import { dbFail } from '@/lib/db-errors';
import { formFile, formString } from '@/lib/forms';
import { isUuid } from '@/lib/ids';
import { log } from '@/lib/log';
import { invalidatePublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { type ActionState, fail, SERVICE_UNAVAILABLE, UNEXPECTED_ERROR } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';
import type { Json } from '@/types/supabase';

const STALE_PREVIEW_DAYS = 3;

/**
 * الخطوة ١: يقرأ الملف المرفوع ويحلّله ويحفظ معاينة بما سيحدث، ولا يكتب في المحتوى.
 * ينتقل المستخدم إلى صفحة المعاينة؛ التطبيق خطوة منفصلة بتأكيد صريح.
 */
export async function previewContentImportAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requirePermission('canManageContent');
  const file = formFile(formData, 'file');
  if (!file) return fail('اختر ملف Excel (.xlsx) أو CSV.');

  // من صفحة نوع بعينه: يُقرأ هذا النوع وحده. بلا نوع: رفع شامل لعدة أوراق.
  const kindParam = formString(formData, 'kind');
  const only = kindParam === '' ? undefined : kindById(kindParam)?.id;
  if (kindParam !== '' && !only) return fail('نوع المحتوى غير معروف.');

  const read = await readUpload(Buffer.from(await file.arrayBuffer()), file.name, only);
  if (!read.ok) return fail(read.message);

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const sheets: StoredSheet[] = read.sheets.map((s) => ({
    kind: s.kind,
    columns: [...s.input.columns],
    rows: s.input.rows.map((r) => ({ n: r.n, cells: r.cells })),
  }));
  const planned = await planUpload(supabase, sheets);
  if (!planned) return fail('تعذّرت قراءة المحتوى الحالي للمقارنة. حاول مرة أخرى.');

  const notes = new Map(read.sheets.map((s) => [s.kind, s.notes]));
  const summary = {
    kinds: planned.plans.map((p) => summarize(p, notes.get(p.kind) ?? [])),
    ignoredSheets: read.ignored,
  };

  // نظّف معاينات هذا المستخدم القديمة غير المطبَّقة
  const cutoff = new Date(Date.now() - STALE_PREVIEW_DAYS * 86_400_000).toISOString();
  await supabase
    .from('content_imports')
    .delete()
    .eq('status', 'previewed')
    .eq('created_by', profile.id)
    .lt('created_at', cutoff);

  const { data, error } = await supabase
    .from('content_imports')
    .insert({
      created_by: profile.id,
      file_name: file.name.slice(0, 200),
      payload: { sheets } as unknown as Json,
      summary: summary as unknown as Json,
    })
    .select('id')
    .single();
  if (error) return dbFail('previewContentImport insert failed', error);
  redirect(`/admin/content-import/${data.id}`);
}

/**
 * الخطوة ٢: يطبّق دفعة معاينة سبق عرضها. يُعاد التخطيط على الحالة الراهنة للقاعدة (لا نثق بالمعاينة القديمة)،
 * ويُكتب بالترتيب ودفعات. الدفعة آمنة للإعادة: إن انقطعت يُكمل التطبيق التالي الباقي.
 */
export async function applyContentImportAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requirePermission('canManageContent');
  const id = formString(formData, 'importId');
  if (!isUuid(id)) return fail('دفعة غير صالحة.');
  if (formString(formData, 'confirm') !== '1') return fail('أكّد أنك راجعت المعاينة.');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { data: row, error } = await supabase
    .from('content_imports')
    .select('id, status, payload')
    .eq('id', id)
    .maybeSingle();
  if (error) return dbFail('applyContentImport read failed', error);
  if (!row) return fail('الدفعة غير موجودة.');
  if (row.status !== 'previewed')
    return fail('طُبّقت هذه الدفعة من قبل. ارفع الملف من جديد لمعاينة جديدة.');

  const payload = row.payload as unknown as { sheets?: StoredSheet[] };
  const sheets = payload.sheets ?? [];
  const planned = await planUpload(supabase, sheets);
  if (!planned) return fail('تعذّرت قراءة المحتوى الحالي. حاول مرة أخرى.');

  const results: KindResult[] | null = await applyPlans(
    supabase,
    profile.id,
    planned.plans,
    planned.ids,
  );
  const summary = {
    kinds: planned.plans.map((p) => summarize(p, [])),
  };
  const stored = results
    ? results.map((r) => ({ ...r, failed: r.failed.slice(0, 100), failedTotal: r.failed.length }))
    : null;
  const { error: upErr } = await supabase
    .from('content_imports')
    .update({
      status: results ? 'applied' : 'failed',
      payload: {} as Json,
      summary: summary as unknown as Json,
      result: (stored ?? { error: UNEXPECTED_ERROR }) as unknown as Json,
      applied_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (upErr) log.error('applyContentImport log update failed', { code: upErr.code });

  for (const path of [
    '/admin/content',
    '/admin/curriculum',
    '/admin/challenges',
    '/admin/engagement',
    '/admin/badges',
    '/admin/faq',
    '/admin/offerings',
    '/admin',
  ]) {
    revalidatePath(path);
  }
  invalidatePublic(PUBLIC_TAGS.faq);
  invalidatePublic(PUBLIC_TAGS.offerings);
  invalidatePublic(PUBLIC_TAGS.siteTexts);
  if (!results)
    return fail('تعذّر إكمال التطبيق. أعد المعاينة وحاول مرة أخرى: الجزء المنجز لا يتكرر.');
  redirect(`/admin/content-import/${id}`);
}

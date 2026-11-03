'use server';

import { revalidatePath } from 'next/cache';
import { createDiscountSchema, setDiscountActiveSchema } from '@/lib/admin/discount-schemas';
import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission } from '@/lib/auth/session';
import { UNEXPECTED_ERROR, fail, ok, type Result } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';
import { cairoLocalToIso } from '@/lib/support/schemas';

export type DiscountState = Result<{ message: string }> | null;

function str(formData: FormData, key: string): string | undefined {
  const v = formData.get(key);
  return typeof v === 'string' && v.trim() !== '' ? v : undefined;
}

/** إنشاء كود خصم. القيمة والنوع لا يُعدَّلان لاحقًا (تحرسهما القاعدة)؛ يُوقَف الكود ويُنشأ غيره. */
export async function createDiscountAction(
  _prev: DiscountState,
  formData: FormData,
): Promise<DiscountState> {
  const profile = await requirePermission('canManageSettings');
  const parsed = createDiscountSchema.safeParse({
    code: str(formData, 'code'),
    kind: str(formData, 'kind'),
    value: str(formData, 'value'),
    maxUses: str(formData, 'maxUses'),
    validUntil: str(formData, 'validUntil'),
    note: str(formData, 'note'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const d = parsed.data;

  // ينتهي الكود في نهاية اليوم المختار بتوقيت القاهرة.
  let validUntil: string | null = null;
  if (d.validUntil) {
    validUntil = cairoLocalToIso(`${d.validUntil}T23:59`);
    if (!validUntil) return fail('تاريخ الانتهاء غير صالح.', 'validUntil');
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const { error } = await supabase.from('discount_codes').insert({
    code: d.code,
    kind: d.kind,
    value: d.value,
    max_uses: d.maxUses ?? null,
    valid_until: validUntil,
    note: d.note ?? null,
    created_by: profile.id,
  });
  if (error) {
    if (error.code === '23505') return fail('هذا الكود موجود بالفعل. اختر اسمًا آخر.', 'code');
    console.error('createDiscount failed', { code: error.code });
    return fail(
      error.code === '23514' || error.code === '42501'
        ? 'بيانات الكود غير مقبولة.'
        : UNEXPECTED_ERROR,
    );
  }
  revalidatePath('/admin/discounts');
  return ok({ message: `أُنشئ الكود ${d.code}.` });
}

export async function setDiscountActiveAction(
  _prev: DiscountState,
  formData: FormData,
): Promise<DiscountState> {
  await requirePermission('canManageSettings');
  const parsed = setDiscountActiveSchema.safeParse({
    id: str(formData, 'id'),
    active: str(formData, 'active'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const { data, error } = await supabase
    .from('discount_codes')
    .update({ is_active: parsed.data.active })
    .eq('id', parsed.data.id)
    .select('id');
  if (error) {
    console.error('setDiscountActive failed', { code: error.code });
    return fail(UNEXPECTED_ERROR);
  }
  if (data.length === 0) return fail('الكود غير موجود.');
  revalidatePath('/admin/discounts');
  return ok({ message: parsed.data.active ? 'فُعّل الكود.' : 'أُوقف الكود.' });
}

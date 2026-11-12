'use server';

import { revalidatePath } from 'next/cache';

import { createDiscountSchema, setDiscountActiveSchema } from '@/lib/admin/discount-schemas';
import { requirePermission } from '@/lib/auth/session';
import { cairoLocalToIso } from '@/lib/cairo-time';
import { formOptional, parseInput } from '@/lib/forms';
import { log } from '@/lib/log';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE, UNEXPECTED_ERROR } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

/** إنشاء كود خصم. القيمة والنوع لا يُعدَّلان لاحقًا (تحرسهما القاعدة)؛ يُوقَف الكود ويُنشأ غيره. */
export async function createDiscountAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requirePermission('canManageSettings');
  const parsed = parseInput(createDiscountSchema, {
    code: formOptional(formData, 'code'),
    kind: formOptional(formData, 'kind'),
    value: formOptional(formData, 'value'),
    maxUses: formOptional(formData, 'maxUses'),
    maxPerGuardian: formOptional(formData, 'maxPerGuardian'),
    validFrom: formOptional(formData, 'validFrom'),
    validUntil: formOptional(formData, 'validUntil'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) return parsed;
  const d = parsed.data;

  // ينتهي الكود في نهاية اليوم المختار بتوقيت القاهرة.
  let validUntil: string | null = null;
  if (d.validUntil) {
    validUntil = cairoLocalToIso(`${d.validUntil}T23:59`);
    if (!validUntil) return fail('تاريخ الانتهاء غير صالح.', 'validUntil');
  }

  // يبدأ الكود من أول اليوم المختار بتوقيت القاهرة (كود موسمي يُجهَّز مسبقًا).
  let validFrom: string | null = null;
  if (d.validFrom) {
    validFrom = cairoLocalToIso(`${d.validFrom}T00:00`);
    if (!validFrom) return fail('تاريخ البدء غير صالح.', 'validFrom');
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.from('discount_codes').insert({
    code: d.code,
    kind: d.kind,
    value: d.value,
    max_uses: d.maxUses ?? null,
    max_per_guardian: d.maxPerGuardian,
    ...(validFrom ? { valid_from: validFrom } : {}),
    valid_until: validUntil,
    note: d.note ?? null,
    created_by: profile.id,
  });
  if (error) {
    if (error.code === '23505') return fail('هذا الكود موجود بالفعل. اختر اسمًا آخر.', 'code');
    log.error('createDiscount failed', { code: error.code });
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
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageSettings');
  const parsed = parseInput(setDiscountActiveSchema, {
    id: formOptional(formData, 'id'),
    active: formOptional(formData, 'active'),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { data, error } = await supabase
    .from('discount_codes')
    .update({ is_active: parsed.data.active })
    .eq('id', parsed.data.id)
    .select('id');
  if (error) {
    log.error('setDiscountActive failed', { code: error.code });
    return fail(UNEXPECTED_ERROR);
  }
  if (data.length === 0) return fail('الكود غير موجود.');
  revalidatePath('/admin/discounts');
  return ok({ message: parsed.data.active ? 'فُعّل الكود.' : 'أُوقف الكود.' });
}

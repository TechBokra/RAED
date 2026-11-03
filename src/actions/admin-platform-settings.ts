'use server';

import { revalidatePath } from 'next/cache';

import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission } from '@/lib/auth/session';
import { formString } from '@/lib/forms';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE, UNEXPECTED_ERROR } from '@/lib/result';
import { CONTACT_KEY, platformSettingsFormSchema, POLICY_KEY } from '@/lib/settings/platform';
import { createServerSupabase } from '@/lib/supabase/server';

const FIELDS = [
  'whatsapp',
  'refundFullDays',
  'refundProcessingDays',
  'retentionAccountMonths',
  'retentionFinancialYears',
  'retentionApplicantMonths',
  'noShowCounts',
] as const;

/** رقم واتساب المنصة وقيم السياسات (الاسترداد/الاحتفاظ/الغياب). تظهر في الصفحات القانونية فور الحفظ. */
export async function updatePlatformSettingsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requirePermission('canManageSettings');
  const parsed = platformSettingsFormSchema.safeParse(
    Object.fromEntries(FIELDS.map((f) => [f, formString(formData, f)])),
  );
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const { whatsapp, ...policy } = parsed.data;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const now = new Date().toISOString();
  const { error } = await supabase.from('site_settings').upsert(
    [
      {
        key: CONTACT_KEY,
        value: whatsapp ?? '',
        is_public: true,
        updated_by: profile.id,
        updated_at: now,
      },
      { key: POLICY_KEY, value: policy, is_public: true, updated_by: profile.id, updated_at: now },
    ],
    { onConflict: 'key' },
  );
  if (error) {
    console.error('updatePlatformSettings failed', { code: error.code });
    return fail(UNEXPECTED_ERROR);
  }

  for (const path of ['/admin/settings', '/privacy', '/terms', '/refund', '/child-protection']) {
    revalidatePath(path);
  }
  return ok({ message: 'حُفظت الإعدادات وتحدّثت الصفحات القانونية.' });
}

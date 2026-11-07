'use server';

import { revalidatePath } from 'next/cache';

import { requirePermission } from '@/lib/auth/session';
import { formString, parseInput } from '@/lib/forms';
import { log } from '@/lib/log';
import { invalidatePublic, PUBLIC_TAGS } from '@/lib/public-cache';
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
  const parsed = parseInput(
    platformSettingsFormSchema,
    Object.fromEntries(FIELDS.map((f) => [f, formString(formData, f)])),
  );
  if (!parsed.success) return parsed;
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
    log.error('updatePlatformSettings failed', { code: error.code });
    return fail(UNEXPECTED_ERROR);
  }

  invalidatePublic(PUBLIC_TAGS.contact, PUBLIC_TAGS.settings);
  for (const path of ['/admin/settings', '/privacy', '/terms', '/refund', '/child-protection']) {
    revalidatePath(path);
  }
  return ok({ message: 'حُفظت الإعدادات وتحدّثت الصفحات القانونية.' });
}

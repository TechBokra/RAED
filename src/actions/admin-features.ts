'use server';

import { revalidatePath } from 'next/cache';

import { requirePermission } from '@/lib/auth/session';
import { log } from '@/lib/log';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE, UNEXPECTED_ERROR } from '@/lib/result';
import { FEATURE_FLAGS, featureFlagsFromForm, FEATURES_KEY } from '@/lib/settings/features';
import { createServerSupabase } from '@/lib/supabase/server';

/** مفاتيح الإطلاق: مربع مُحدَّد = مفتوح. تُحفظ كلها دفعة واحدة. */
export async function updateFeatureFlagsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requirePermission('canManageSettings');
  const flags = featureFlagsFromForm((key) => formData.get(key) === 'on');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.from('site_settings').upsert(
    {
      key: FEATURES_KEY,
      value: flags,
      is_public: true,
      updated_by: profile.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key' },
  );
  if (error) {
    log.error('updateFeatureFlags failed', { code: error.code });
    return fail(UNEXPECTED_ERROR);
  }

  for (const path of ['/admin/settings', '/signup', '/become-a-trainer', '/account']) {
    revalidatePath(path);
  }
  const closed = FEATURE_FLAGS.filter((f) => !flags[f.key]).length;
  return ok({
    message: closed === 0 ? 'كل الميزات مفتوحة.' : `حُفظت المفاتيح (${closed} مغلقة حاليًا).`,
  });
}

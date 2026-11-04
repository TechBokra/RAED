'use server';

import { revalidatePath } from 'next/cache';

import { requirePermission } from '@/lib/auth/session';
import { dbUserMessage } from '@/lib/db-errors';
import { invalidatePublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { SITE_SECTIONS, SITE_SECTIONS_KEY } from '@/lib/site/sections';
import { createServerSupabase } from '@/lib/supabase/server';

/** يحفظ مفاتيح الأقسام كلها دفعة واحدة (مربع محدد = ظاهر/مفعَّل). */
export async function saveSiteSectionsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const value = Object.fromEntries(SITE_SECTIONS.map((s) => [s.key, formData.get(s.key) === 'on']));

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_set_content_setting', {
    p_key: SITE_SECTIONS_KEY,
    p_value: value,
  });
  if (error) {
    console.error('saveSiteSections failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  invalidatePublic(PUBLIC_TAGS.siteSections, PUBLIC_TAGS.ads);
  for (const path of [
    '/',
    '/workshops',
    '/faq',
    '/about',
    '/pillars',
    '/how-it-works',
    '/pricing',
    '/admin/site',
  ]) {
    revalidatePath(path);
  }
  const off = SITE_SECTIONS.filter((s) => !value[s.key]).length;
  return ok({ message: `حُفظت الإعدادات (${off} متوقفة حاليًا).` });
}

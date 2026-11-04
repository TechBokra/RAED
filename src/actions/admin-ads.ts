'use server';

import { revalidatePath } from 'next/cache';

import { adFormSchema } from '@/lib/ads/placements';
import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission } from '@/lib/auth/session';
import { getCloudinaryConfig, isOurCloudinaryImage } from '@/lib/cloudinary';
import { dbUserMessage } from '@/lib/db-errors';
import { formOptional, formString, formStrings } from '@/lib/forms';
import { invalidatePublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

const UUID = /^[0-9a-f-]{36}$/i;

function revalidateAds() {
  invalidatePublic(PUBLIC_TAGS.ads);
  for (const path of [
    '/',
    '/about',
    '/pillars',
    '/how-it-works',
    '/pricing',
    '/workshops',
    '/faq',
    '/admin/ads',
    '/admin/site',
  ]) {
    revalidatePath(path);
  }
}

/** ينشئ إعلانًا (موقوفًا دائمًا) أو يعدّل إعلانًا قائمًا. التفعيل خطوة منفصلة. */
export async function saveAdAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requirePermission('canManageContent');
  const id = formOptional(formData, 'id');
  if (id && !UUID.test(id)) return fail('إعلان غير صالح.');

  const parsed = adFormSchema.safeParse({
    title: formString(formData, 'title'),
    advertiserName: formString(formData, 'advertiserName'),
    imageUrl: formString(formData, 'imageUrl'),
    imageUrlMobile: formString(formData, 'imageUrlMobile'),
    linkUrl: formString(formData, 'linkUrl'),
    placements: formStrings(formData, 'placements'),
    startsAt: formString(formData, 'startsAt'),
    endsAt: formString(formData, 'endsAt'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const d = parsed.data;

  const config = getCloudinaryConfig();
  if (!config) return fail('رفع الصور غير مهيأ بعد (إعدادات Cloudinary ناقصة).');
  for (const [field, url] of [
    ['imageUrl', d.imageUrl],
    ['imageUrlMobile', d.imageUrlMobile],
  ] as const) {
    if (url !== null && !isOurCloudinaryImage(url, config.cloudName, ['raed/ads'])) {
      return fail('الصورة يجب أن تكون مرفوعة من هنا (زر رفع الصورة).', field);
    }
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const row = {
    title: d.title,
    advertiser_name: d.advertiserName,
    image_url: d.imageUrl,
    image_url_mobile: d.imageUrlMobile,
    link_url: d.linkUrl,
    placements: d.placements,
    starts_at: d.startsAt,
    ends_at: d.endsAt,
  };
  const { error } = id
    ? await supabase.from('ads').update(row).eq('id', id)
    : await supabase.from('ads').insert({ ...row, created_by: profile.id });
  if (error) {
    console.error('saveAd failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidateAds();
  return ok({
    message: id ? 'حُفظ التعديل.' : 'أُنشئ الإعلان موقوفًا. فعّله من القائمة حين تريد ظهوره.',
  });
}

/** تفعيل الإعلان أو إيقافه (يُسجَّل في سجل القرارات تلقائيًا). */
export async function setAdActiveAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const id = formString(formData, 'id');
  const active = formString(formData, 'active') === 'true';
  if (!UUID.test(id)) return fail('إعلان غير صالح.');
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.from('ads').update({ is_active: active }).eq('id', id);
  if (error) {
    console.error('setAdActive failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidateAds();
  return ok({ message: active ? 'فُعِّل الإعلان.' : 'أُوقف الإعلان.' });
}

export async function deleteAdAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requirePermission('canManageContent');
  const id = formString(formData, 'id');
  if (!UUID.test(id)) return fail('إعلان غير صالح.');
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.from('ads').delete().eq('id', id);
  if (error) {
    console.error('deleteAd failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidateAds();
  return ok({ message: 'حُذف الإعلان.' });
}

'use server';

import { requirePermission } from '@/lib/auth/session';
import type { SignedUpload } from '@/lib/integrations/cloudinary';
import { CLOUDINARY_FOLDERS, getCloudinaryConfig, signUpload } from '@/lib/integrations/cloudinary';
import { fail, ok, type Result } from '@/lib/result';

/** مجلدات الرفع من لوحة الإدارة: صور الموقع والإعلانات فقط. */
const ADMIN_UPLOAD_FOLDERS = ['raed/site', 'raed/ads'] as const;

/**
 * توقيع رفع مباشر إلى Cloudinary. الملف لا يمر بخادمنا والسر لا يغادره؛
 * الصيغ المسموحة موقَّعة ضمن الطلب. لا يُوقَّع إلا لمن يملك صلاحية إدارة المحتوى.
 */
export async function signImageUploadAction(folder: string): Promise<Result<SignedUpload>> {
  await requirePermission('canManageContent');
  const allowed = ADMIN_UPLOAD_FOLDERS.find((f) => f === folder);
  if (!allowed || !CLOUDINARY_FOLDERS.includes(allowed)) return fail('مجلد الرفع غير مسموح.');
  const config = getCloudinaryConfig();
  if (!config) return fail('رفع الصور غير مهيأ بعد (إعدادات Cloudinary ناقصة).');
  return ok(signUpload(allowed, config));
}

import { createHash } from 'node:crypto';

/**
 * Cloudinary — للصور العامة غير الحساسة فقط (محتوى التحديات، صور المدربين، التسويق).
 *
 * ⚠️ لا إيصالات دفع ولا صور أطفال هنا: تلك في Supabase Storage الخاص وتحميها RLS
 * (docs/adr/0007-storage-split.md). المجلدات المسموحة محصورة في قائمة بيضاء.
 *
 * التوقيع يحتاج السر، فلا تُستدعى `signUpload` إلا من كود خادم يتحقق من الدور أولًا.
 */

export const CLOUDINARY_FOLDERS = ['raed/content', 'raed/trainers', 'raed/site'] as const;
export type CloudinaryFolder = (typeof CLOUDINARY_FOLDERS)[number];

export type CloudinaryConfig = { cloudName: string; apiKey: string; apiSecret: string };

type Env = Record<string, string | undefined>;

/** يرجع null إن نقص أي متغير، فتعرض الشاشة حالة صادقة (لا رفع وهمي). */
export function getCloudinaryConfig(env: Env = process.env): CloudinaryConfig | null {
  const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = env.CLOUDINARY_API_SECRET?.trim();
  if (!cloudName || !apiKey || !apiSecret) return null;
  if (!/^[a-z0-9_-]{2,60}$/i.test(cloudName) || !/^\d{6,20}$/.test(apiKey)) return null;
  return { cloudName, apiKey, apiSecret };
}

export type SignedUpload = {
  uploadUrl: string;
  apiKey: string;
  timestamp: number;
  folder: CloudinaryFolder;
  signature: string;
};

/** توقيع رفع من المتصفح مباشرة: الملف لا يمر بخادمنا والسر لا يغادره. */
export function signUpload(
  folder: CloudinaryFolder,
  config: CloudinaryConfig,
  now: Date = new Date(),
): SignedUpload {
  if (!CLOUDINARY_FOLDERS.includes(folder)) {
    throw new Error('مجلد رفع غير مسموح');
  }
  const timestamp = Math.floor(now.getTime() / 1000);
  // المعاملات الموقَّعة مرتبة أبجديًا، ثم يُلحق السر (مواصفة Cloudinary).
  const toSign = `folder=${folder}&timestamp=${timestamp}`;
  const signature = createHash('sha1')
    .update(toSign + config.apiSecret)
    .digest('hex');
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    apiKey: config.apiKey,
    timestamp,
    folder,
    signature,
  };
}

const PUBLIC_ID = /^[a-zA-Z0-9][a-zA-Z0-9/_-]{0,200}$/;

/** رابط صورة عامة محسَّنة. يرجع null لمعرّف غير صالح بدل بناء رابط مشبوه. */
export function imageUrl(cloudName: string, publicId: string, width: number): string | null {
  if (!PUBLIC_ID.test(publicId) || publicId.includes('..')) return null;
  if (!Number.isInteger(width) || width < 16 || width > 2400) return null;
  return `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto,w_${width}/${publicId}`;
}

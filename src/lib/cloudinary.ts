import { createHash } from 'node:crypto';

/**
 * Cloudinary — للصور العامة غير الحساسة فقط (محتوى التحديات، صور المدربين، التسويق).
 *
 * ⚠️ لا إيصالات دفع ولا صور أطفال هنا: تلك في Supabase Storage الخاص وتحميها RLS
 * (docs/adr/0007-storage-split.md). المجلدات المسموحة محصورة في قائمة بيضاء.
 *
 * التوقيع يحتاج السر، فلا تُستدعى `signUpload` إلا من كود خادم يتحقق من الدور أولًا.
 */

export const CLOUDINARY_FOLDERS = [
  'raed/content',
  'raed/trainers',
  'raed/site',
  'raed/ads',
] as const;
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

/** صيغ الصور المسموحة عند الرفع (موقَّعة ضمن الطلب فلا يستطيع المتصفح تجاوزها). */
const ALLOWED_IMAGE_FORMATS = 'jpg,jpeg,png,webp,avif';

export type SignedUpload = {
  uploadUrl: string;
  apiKey: string;
  timestamp: number;
  folder: CloudinaryFolder;
  allowedFormats: string;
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
  const toSign = `allowed_formats=${ALLOWED_IMAGE_FORMATS}&folder=${folder}&timestamp=${timestamp}`;
  const signature = createHash('sha1')
    .update(toSign + config.apiSecret)
    .digest('hex');
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    apiKey: config.apiKey,
    timestamp,
    folder,
    allowedFormats: ALLOWED_IMAGE_FORMATS,
    signature,
  };
}

/**
 * يقبل رابط صورة رفعناه نحن فقط: سحابتنا + مجلد مسموح + معرّف بسيط.
 * هذا ما يمنع حفظ رابط خارجي (تتبّع أو محتوى غير لائق) كصورة في موقع للأطفال.
 */
export function isOurCloudinaryImage(
  url: string,
  cloudName: string,
  folders: readonly CloudinaryFolder[] = CLOUDINARY_FOLDERS,
): boolean {
  if (url.length > 400) return false;
  const prefix = `https://res.cloudinary.com/${cloudName}/image/upload/`;
  if (!url.startsWith(prefix)) return false;
  const rest = url.slice(prefix.length);
  const m = /^(?:v\d{1,12}\/)?(raed\/[a-z]+)\/[A-Za-z0-9_-]{1,120}(?:\.[a-z0-9]{3,4})?$/.exec(rest);
  return m !== null && folders.includes(m[1] as CloudinaryFolder);
}

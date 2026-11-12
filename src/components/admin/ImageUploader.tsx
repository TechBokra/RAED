'use client';

import { useId, useState } from 'react';

import { signImageUploadAction } from '@/actions/admin/uploads';
import { smallSecondaryButton } from '@/components/ui/styles';
import type { SignedUpload } from '@/lib/integrations/cloudinary';
import type { Result } from '@/lib/result';

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

type Props = {
  /** مجلد لوحة الإدارة (يوقّعه signImageUploadAction)؛ أو مرّر `sign` لتوقيع مخصص (مثل رفع المدرب لصورته). */
  folder?: 'raed/site' | 'raed/ads';
  sign?: () => Promise<Result<SignedUpload>>;
  onUploaded: (url: string) => void;
  label?: string;
};

/**
 * رفع صورة مباشرة إلى Cloudinary: الخادم يوقّع الطلب بعد التحقق من الصلاحية، والملف لا يمر بخادمنا.
 * الأنواع (JPG/PNG/WebP/AVIF) موقَّعة ضمن الطلب، والحد 5 ميجابايت.
 */
export function ImageUploader({ folder, sign, onUploaded, label = 'رفع صورة' }: Props) {
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handle(file: File) {
    setError(null);
    if (!TYPES.has(file.type)) return setError('الصيغ المسموحة: JPG وPNG وWebP وAVIF.');
    if (file.size > MAX_BYTES) return setError('حجم الصورة أكبر من 5 ميجابايت.');
    setBusy(true);
    try {
      const signed = sign ? await sign() : folder ? await signImageUploadAction(folder) : null;
      if (!signed) return setError('تعذّر تجهيز الرفع.');
      if (!signed.success) return setError(signed.error);
      const s = signed.data;
      const body = new FormData();
      body.append('file', file);
      body.append('api_key', s.apiKey);
      body.append('timestamp', String(s.timestamp));
      body.append('folder', s.folder);
      body.append('allowed_formats', s.allowedFormats);
      body.append('signature', s.signature);
      const res = await fetch(s.uploadUrl, { method: 'POST', body });
      const json = (await res.json().catch(() => null)) as { secure_url?: unknown } | null;
      if (!res.ok || typeof json?.secure_url !== 'string') {
        return setError('تعذّر رفع الصورة. تأكد من الصيغة والحجم وحاول مجددًا.');
      }
      onUploaded(json.secure_url);
    } catch {
      setError('تعذّر الاتصال بخدمة الصور. حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <label
        htmlFor={inputId}
        className={`${smallSecondaryButton} inline-block cursor-pointer ${busy ? 'pointer-events-none opacity-60' : ''}`}
      >
        {busy ? 'جارٍ الرفع…' : label}
      </label>
      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void handle(file);
        }}
      />
      {error ? (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

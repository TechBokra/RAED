'use client';

import Image from 'next/image';
import { useActionState, useState } from 'react';

import { ImageUploader } from '@/components/admin/ImageUploader';
import { InlineMessage } from '@/components/ui/FormMessage';
import {
  compactInputClass,
  smallPrimaryButton,
  smallSecondaryButton,
} from '@/components/ui/styles';
import { transformedImageUrl } from '@/lib/integrations/cloudinary-url';
import type { FormAction } from '@/lib/result';
import type { SiteImage, SiteImageSlot } from '@/lib/site/image-slots';

type Props = { action: FormAction; slot: SiteImageSlot; current: SiteImage | null };

/** مساحة صورة واحدة: معاينة بالمقاس الفعلي، رفع، وصف بديل، حفظ أو إزالة. */
export function SiteImageForm({ action, slot, current }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [url, setUrl] = useState(current?.url ?? '');
  const [alt, setAlt] = useState(current?.alt ?? '');
  const changed = url !== (current?.url ?? '') || alt !== (current?.alt ?? '');
  const ratio = slot.fit === 'fill' && 'ratio' in slot ? slot.ratio.replace(':', ' / ') : '3 / 1';

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-[14rem_1fr]">
      <input type="hidden" name="slot" value={slot.key} />
      <input type="hidden" name="url" value={url} />
      <div
        className="relative w-full overflow-hidden rounded-xl border border-raed-green/15 bg-raed-sand/40"
        style={{ aspectRatio: ratio }}
      >
        {url ? (
          <Image
            src={transformedImageUrl(url, {
              width: 480,
              ratio: 'ratio' in slot ? slot.ratio : undefined,
              fit: slot.fit,
            })}
            alt={alt || slot.label}
            fill
            unoptimized
            sizes="14rem"
            className={slot.fit === 'contain' ? 'object-contain p-2' : 'object-cover'}
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center p-2 text-center text-xs text-raed-green/70">
            لا صورة بعد
          </span>
        )}
      </div>
      <div className="space-y-2">
        <div>
          <p className="font-bold">{slot.label}</p>
          <p className="text-xs text-raed-green/70">{slot.location}</p>
          <p className="text-xs text-raed-green/70">{slot.hint}</p>
        </div>
        <ImageUploader
          folder="raed/site"
          onUploaded={setUrl}
          label={url ? 'استبدال الصورة' : 'رفع صورة'}
        />
        <input
          name="alt"
          value={alt}
          onChange={(e) => setAlt(e.target.value)}
          placeholder="وصف الصورة لقارئات الشاشة (مثال: مدرب يتحدث مع طفل في جلسة)"
          maxLength={200}
          className={compactInputClass}
          aria-label={`وصف صورة ${slot.label}`}
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={pending || !url || !changed}
            className={smallPrimaryButton}
          >
            {pending ? 'لحظة…' : 'حفظ'}
          </button>
          {current ? (
            <button
              type="submit"
              name="intent"
              value="remove"
              disabled={pending}
              className={smallSecondaryButton}
              formNoValidate
            >
              إزالة الصورة
            </button>
          ) : null}
          <InlineMessage state={state} />
        </div>
      </div>
    </form>
  );
}

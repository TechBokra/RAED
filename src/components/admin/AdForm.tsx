'use client';

import Image from 'next/image';
import { useActionState, useState } from 'react';

import { ImageUploader } from '@/components/admin/ImageUploader';
import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import { AD_PLACEMENTS } from '@/lib/ads/placements';
import { transformedImageUrl } from '@/lib/integrations/cloudinary-url';
import type { FormAction } from '@/lib/result';

export type AdFormInitial = {
  id?: string;
  title: string;
  advertiserName: string;
  imageUrl: string;
  imageUrlMobile: string;
  linkUrl: string;
  placements: string[];
  startsAt: string;
  endsAt: string;
};

export const EMPTY_AD: AdFormInitial = {
  title: '',
  advertiserName: '',
  imageUrl: '',
  imageUrlMobile: '',
  linkUrl: '',
  placements: [],
  startsAt: '',
  endsAt: '',
};

function Preview({ url, ratio, width }: { url: string; ratio: string; width: number }) {
  if (!url) return null;
  return (
    <div
      className="relative mt-2 w-full max-w-md overflow-hidden rounded-lg border border-raed-green/15"
      style={{ aspectRatio: ratio.replace(':', ' / ') }}
    >
      <Image
        src={transformedImageUrl(url, { width, ratio, fit: 'fill' })}
        alt="معاينة الإعلان"
        fill
        unoptimized
        sizes="28rem"
        className="object-cover"
      />
    </div>
  );
}

/** نموذج إعلان (إنشاء أو تعديل). يُنشأ موقوفًا ويُفعَّل من القائمة. التواريخ بتوقيت القاهرة. */
export function AdForm({ action, initial }: { action: FormAction; initial: AdFormInitial }) {
  const [state, formAction, pending] = useActionState(action, null);
  const [imageUrl, setImageUrl] = useState(initial.imageUrl);
  const [imageUrlMobile, setImageUrlMobile] = useState(initial.imageUrlMobile);
  const err = (f: string) => fieldErrorOf(state, f);

  return (
    <form action={formAction} className="max-w-2xl space-y-4">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="imageUrl" value={imageUrl} />
      <input type="hidden" name="imageUrlMobile" value={imageUrlMobile} />

      <Field id="title" label="عنوان الإعلان (للإدارة ولقارئات الشاشة)" error={err('title')}>
        <input
          {...fieldProps('title', err('title'))}
          defaultValue={initial.title}
          maxLength={120}
          className={inputClass}
        />
      </Field>
      <Field id="advertiserName" label="اسم المعلن" optional error={err('advertiserName')}>
        <input
          {...fieldProps('advertiserName', err('advertiserName'))}
          defaultValue={initial.advertiserName}
          maxLength={120}
          className={inputClass}
        />
      </Field>

      <div>
        <p className="mb-1.5 text-sm font-semibold">صورة الإعلان (عريضة 6:1، مثال 1600×267)</p>
        <ImageUploader
          folder="raed/ads"
          onUploaded={setImageUrl}
          label={imageUrl ? 'استبدال الصورة' : 'رفع الصورة'}
        />
        <Preview url={imageUrl} ratio="6:1" width={800} />
        {err('imageUrl') ? <p className="mt-1.5 text-sm text-red-600">{err('imageUrl')}</p> : null}
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">
          صورة الجوال{' '}
          <span className="font-normal text-raed-green/70">(اختياري، 3:1، مثال 900×300)</span>
        </p>
        <ImageUploader
          folder="raed/ads"
          onUploaded={setImageUrlMobile}
          label={imageUrlMobile ? 'استبدال صورة الجوال' : 'رفع صورة للجوال'}
        />
        <Preview url={imageUrlMobile} ratio="3:1" width={600} />
      </div>

      <Field
        id="linkUrl"
        label="رابط التحويل"
        optional
        hint="https://… لجهة خارجية، أو مسار داخلي مثل /pricing. بدون رابط = لافتة بلا نقر."
        error={err('linkUrl')}
      >
        <input
          {...fieldProps('linkUrl', err('linkUrl'))}
          defaultValue={initial.linkUrl}
          dir="ltr"
          maxLength={500}
          className={inputClass}
        />
      </Field>

      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">أماكن الظهور</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {AD_PLACEMENTS.map((p) => (
            <label
              key={p.key}
              className="flex items-center gap-2 rounded-lg border border-raed-green/15 bg-white px-3 py-2 text-sm"
            >
              <input
                type="checkbox"
                name="placements"
                value={p.key}
                defaultChecked={initial.placements.includes(p.key)}
                className="h-4 w-4"
              />
              {p.label}
            </label>
          ))}
        </div>
        {err('placements') ? (
          <p className="mt-1.5 text-sm text-red-600">{err('placements')}</p>
        ) : null}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="startsAt" label="يبدأ (بتوقيت القاهرة)" optional error={err('startsAt')}>
          <input
            {...fieldProps('startsAt', err('startsAt'))}
            type="datetime-local"
            defaultValue={initial.startsAt}
            className={inputClass}
          />
        </Field>
        <Field id="endsAt" label="ينتهي (بتوقيت القاهرة)" optional error={err('endsAt')}>
          <input
            {...fieldProps('endsAt', err('endsAt'))}
            type="datetime-local"
            defaultValue={initial.endsAt}
            className={inputClass}
          />
        </Field>
      </div>

      <FormMessage state={state} />
      <button type="submit" disabled={pending || !imageUrl} className={primaryButton}>
        {pending ? 'لحظة…' : initial.id ? 'حفظ التعديل' : 'إنشاء الإعلان (موقوفًا)'}
      </button>
    </form>
  );
}

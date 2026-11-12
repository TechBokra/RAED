'use client';

import Image from 'next/image';
import { useActionState, useState } from 'react';

import { signTrainerPhotoUploadAction } from '@/actions/instructor';
import { ImageUploader } from '@/components/admin/ImageUploader';
import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import { BIO_MAX, BIO_MIN, safeAvatarUrl, SPECIALTIES_MAX } from '@/lib/instructor/profile';
import { transformedImageUrl } from '@/lib/integrations/cloudinary-url';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  initial: {
    bio: string;
    specialties: string[];
    yearsExperience: number | null;
    avatarUrl: string | null;
  };
};

/** نموذج ملفي العام: يُرسَل للمراجعة ولا يظهر للزائر قبل اعتماد الإدارة. */
export function InstructorProfileForm({ action, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [avatar, setAvatar] = useState(safeAvatarUrl(initial.avatarUrl) ?? '');
  const [bio, setBio] = useState(initial.bio);
  const err = (f: string) => fieldErrorOf(state, f);

  return (
    <form action={formAction} className="max-w-2xl space-y-5">
      <input type="hidden" name="avatarUrl" value={avatar} />

      <div className="flex items-center gap-4">
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border border-raed-green/15 bg-raed-sand/40">
          {avatar ? (
            <Image
              src={transformedImageUrl(avatar, { width: 240, ratio: '1:1', fit: 'fill' })}
              alt="صورتك الشخصية"
              fill
              unoptimized
              sizes="6rem"
              className="object-cover"
            />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center p-2 text-center text-xs text-raed-green/70">
              أفاتار رائد
            </span>
          )}
        </div>
        <div className="space-y-1">
          <ImageUploader
            sign={signTrainerPhotoUploadAction}
            onUploaded={setAvatar}
            label={avatar ? 'استبدال الصورة' : 'رفع صورة شخصية'}
          />
          <p className="text-xs text-raed-green/70">
            الصورة اختيارية وتُراجَعها الإدارة قبل ظهورها. بلا صورة يظهر أفاتار رائد. صورة واضحة
            لوجهك بزي لائق، JPG أو PNG أو WebP حتى 5 ميجابايت.
          </p>
          {err('avatarUrl') ? (
            <p role="alert" className="text-xs text-red-600">
              {err('avatarUrl')}
            </p>
          ) : null}
        </div>
      </div>

      <Field
        id="bio"
        label="نبذة تعريفية"
        hint={`من ${BIO_MIN} إلى ${BIO_MAX} حرف: خلفيتك وأسلوبك مع الأطفال. لا أرقام تواصل ولا روابط.`}
        error={err('bio')}
      >
        <textarea
          {...fieldProps('bio', err('bio'))}
          name="bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          rows={6}
          maxLength={BIO_MAX}
          className={inputClass}
        />
        <p className="mt-1 text-xs tabular-nums text-raed-green/70">
          {bio.trim().length} / {BIO_MAX}
        </p>
      </Field>

      <Field
        id="specialties"
        label="التخصصات"
        hint={`سطر لكل تخصص أو افصل بفاصلة (حتى ${SPECIALTIES_MAX}). مثال: إرشاد أسري، تفكير إبداعي.`}
        error={err('specialties')}
      >
        <textarea
          {...fieldProps('specialties', err('specialties'))}
          name="specialties"
          defaultValue={initial.specialties.join('\n')}
          rows={3}
          className={inputClass}
        />
      </Field>

      <Field id="yearsExperience" label="سنوات الخبرة مع الأطفال" error={err('yearsExperience')}>
        <input
          {...fieldProps('yearsExperience', err('yearsExperience'))}
          name="yearsExperience"
          type="number"
          inputMode="numeric"
          min={0}
          max={60}
          defaultValue={initial.yearsExperience ?? ''}
          className={inputClass}
        />
      </Field>

      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'جارٍ الإرسال…' : 'إرسال للمراجعة'}
      </button>
    </form>
  );
}

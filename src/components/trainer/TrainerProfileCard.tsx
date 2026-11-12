import { Compass } from 'lucide-react';
import Image from 'next/image';

import { transformedImageUrl } from '@/lib/integrations/cloudinary-url';
import { DOMAIN_LABELS } from '@/lib/labels';

export type TrainerCardData = {
  displayName: string;
  bio: string;
  specialties: string[];
  yearsExperience: number | null;
  /** بلا صورة معتمدة يظهر أفاتار رائد (قرار المالك: الصورة الحقيقية اختيارية بموافقة الإدارة). */
  avatarUrl: string | null;
  /** مجالات الاعتماد (اختياري: يظهر في الصفحة العامة فقط). */
  domains?: string[];
};

/** بطاقة مدرب بملفه المعتمد: صورة واسم وخبرة ونبذة وتخصصات. مشتركة بين الصفحة العامة ولوحة ولي الأمر. */
export function TrainerProfileCard({ trainer: t }: { trainer: TrainerCardData }) {
  return (
    <div className="flex gap-4">
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full bg-raed-sand">
        {t.avatarUrl ? (
          <Image
            src={transformedImageUrl(t.avatarUrl, { width: 240, ratio: '1:1', fit: 'fill' })}
            alt={`صورة المدرب ${t.displayName}`}
            fill
            unoptimized
            sizes="5rem"
            className="object-cover"
          />
        ) : (
          <span
            role="img"
            aria-label="أفاتار رائد"
            className="absolute inset-0 flex items-center justify-center bg-raed-green text-raed-orange"
          >
            <Compass className="h-8 w-8" aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="min-w-0 space-y-2">
        <h3 className="text-base font-extrabold">{t.displayName}</h3>
        {t.yearsExperience !== null ? (
          <p className="text-xs text-raed-green/75">
            خبرة <span className="tabular-nums">{t.yearsExperience}</span> سنة مع الأطفال
          </p>
        ) : null}
        <p className="whitespace-pre-line text-sm leading-relaxed text-raed-green/85">{t.bio}</p>
        <ul className="flex flex-wrap gap-1.5" aria-label="التخصصات">
          {t.specialties.map((s) => (
            <li key={s} className="rounded-full bg-raed-sand px-2.5 py-0.5 text-xs font-semibold">
              {s}
            </li>
          ))}
        </ul>
        {t.domains && t.domains.length > 0 ? (
          <p className="text-xs text-raed-green/75">
            معتمد في: {t.domains.map((d) => DOMAIN_LABELS[d] ?? d).join('، ')}
          </p>
        ) : null}
      </div>
    </div>
  );
}

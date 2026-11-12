import Image from 'next/image';
import type { ReactNode } from 'react';

import { getSiteImages } from '@/data/site/site-images';
import { transformedImageUrl } from '@/lib/integrations/cloudinary-url';
import { getImageSlot, type SiteImageKey } from '@/lib/site/image-slots';

type Props = {
  slot: SiteImageKey;
  /** أيقونة اللوحة الزخرفية حين لا توجد صورة مرفوعة (لا صورة وهمية تُعرض كأنها حقيقية). */
  fallback: ReactNode;
  className?: string;
  priority?: boolean;
  sizes?: string;
  /** لون اللوحة الزخرفية حين لا توجد صورة (لتمييز الباقات مثلًا). */
  tone?: keyof typeof TONES;
  /** بلا حدود ولا زوايا ولا ظل: للصورة داخل بطاقة تتولى هي الإطار. */
  bare?: boolean;
};

const TONES = {
  green: 'from-raed-green to-raed-green-light',
  orange: 'from-raed-orange-deep to-raed-orange',
  night: 'from-raed-green-dark to-raed-green',
} as const;

/**
 * صورة مساحة من سجلّ المساحات. إن رفعت الإدارة صورة تُعرض مقصوصة على نسبة المساحة (Cloudinary)،
 * وإلا تُعرض لوحة زخرفية بهوية رائد بنفس المقاس، فلا فراغ في الصفحة ولا صورة مستعارة من الإنترنت.
 * المقاس محجوز بنسبة ثابتة (aspect-ratio) فلا يقفز المحتوى عند التحميل.
 */
export async function SlotImage({
  slot,
  fallback,
  className = '',
  priority = false,
  sizes,
  tone = 'green',
  bare = false,
}: Props) {
  const def = getImageSlot(slot);
  if (!def) return null;
  const images = await getSiteImages();
  const image = images[slot];
  const ratio = 'ratio' in def ? def.ratio.replace(':', ' / ') : '3 / 1';

  return (
    <div
      className={`relative isolate overflow-hidden ${
        bare ? '' : 'rounded-2xl border border-raed-green/10 shadow-xs'
      } ${className}`}
      style={{ aspectRatio: ratio }}
    >
      {image ? (
        <Image
          src={transformedImageUrl(image.url, {
            width: def.width,
            ratio: 'ratio' in def ? def.ratio : undefined,
            fit: def.fit,
          })}
          alt={image.alt}
          fill
          unoptimized
          priority={priority}
          sizes={sizes ?? '(min-width: 1024px) 40vw, 100vw'}
          className={def.fit === 'contain' ? 'object-contain p-2' : 'object-cover'}
        />
      ) : (
        <div
          aria-hidden="true"
          className={`absolute inset-0 flex items-center justify-center bg-gradient-to-br ${TONES[tone]} text-white`}
        >
          <span className="absolute -top-8 -right-8 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(232,137,43,0.38),transparent_70%)]" />
          <span className="absolute -bottom-10 -left-6 h-52 w-52 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.14),transparent_70%)]" />
          {/* نقاط خفيفة وحلقتان متحدتا المركز: عمق بصري بلا صورة ولا وزن إضافي */}
          <span className="absolute inset-0 opacity-[0.14] [background-image:radial-gradient(circle,#fff_1px,transparent_1.5px)] [background-size:18px_18px]" />
          <span className="absolute h-44 w-44 rounded-full border border-white/10" />
          <span className="absolute h-28 w-28 rounded-full border border-white/15" />
          <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/25 [&>svg]:h-9 [&>svg]:w-9 sm:h-24 sm:w-24 sm:[&>svg]:h-11 sm:[&>svg]:w-11">
            {fallback}
          </span>
        </div>
      )}
    </div>
  );
}

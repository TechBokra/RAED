'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

import type { PublicAd } from '@/data/ads';
import { transformedImageUrl } from '@/lib/cloudinary';

const ROTATE_MS = 6000;

/**
 * شريط الإعلانات. اعتبارات منصة للأطفال:
 *  • علامة «إعلان» ظاهرة دائمًا (حتى لو المعلن رائد نفسها).
 *  • ارتفاع ثابت بنسبة الصورة، فلا ينزلق المحتوى فيُنقر شيء بالخطأ.
 *  • يحترم prefers-reduced-motion (لا تبديل تلقائي)، ويتوقف عند المرور والتركيز.
 *  • النقر عبر /go/ad/<id> ليُعدّ على الخادم، والهدف يُقرأ من القاعدة لا من الرابط.
 */
export function AdSlider({ ads, placement }: { ads: PublicAd[]; placement: string }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const count = ads.length;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    if (count < 2 || paused || reduced) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => clearInterval(timer);
  }, [count, paused, reduced]);

  if (count === 0) return null;
  const active = Math.min(index, count - 1);

  return (
    <section
      aria-label="إعلانات"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="relative overflow-hidden rounded-2xl border border-raed-green/10 bg-raed-sand/40">
        <div className="relative aspect-[3/1] w-full sm:aspect-[6/1]">
          {ads.map((ad, i) => (
            <AdFrame key={ad.id} ad={ad} placement={placement} active={i === active} />
          ))}
        </div>
        <span className="pointer-events-none absolute start-2 top-2 rounded-md bg-raed-green/80 px-2 py-0.5 text-xs font-bold text-white">
          إعلان
        </span>
      </div>
      {count > 1 ? (
        <div className="mt-1 flex items-center justify-center">
          {ads.map((ad, i) => (
            <button
              key={ad.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`الإعلان ${i + 1} من ${count}`}
              aria-current={i === active}
              className="inline-flex h-11 w-11 items-center justify-center focus-visible:ring-2 focus-visible:ring-raed-orange focus-visible:outline-none"
            >
              <span
                className={`block h-2 rounded-full transition-all ${i === active ? 'w-5 bg-raed-green' : 'w-2 bg-raed-green/30'}`}
              />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function AdFrame({ ad, placement, active }: { ad: PublicAd; placement: string; active: boolean }) {
  const alt = ad.advertiserName ? `إعلان من ${ad.advertiserName}` : ad.title;
  const desktop = transformedImageUrl(ad.imageUrl, { width: 1600, ratio: '6:1', fit: 'fill' });
  const mobile = transformedImageUrl(ad.imageUrlMobile ?? ad.imageUrl, {
    width: 900,
    ratio: '3:1',
    fit: 'fill',
  });
  const frame = `absolute inset-0 transition-opacity duration-500 ${active ? 'opacity-100' : 'pointer-events-none opacity-0'}`;
  const image = (
    <>
      <Image
        src={mobile}
        alt={alt}
        fill
        unoptimized
        sizes="100vw"
        className="object-cover sm:hidden"
      />
      <Image
        src={desktop}
        alt=""
        aria-hidden="true"
        fill
        unoptimized
        sizes="100vw"
        className="hidden object-cover sm:block"
      />
    </>
  );

  if (!ad.hasLink) {
    return (
      <div className={frame} aria-hidden={!active}>
        {image}
      </div>
    );
  }
  return (
    <a
      href={`/go/ad/${ad.id}?p=${encodeURIComponent(placement)}`}
      className={frame}
      aria-hidden={!active}
      tabIndex={active ? undefined : -1}
      {...(ad.isInternal ? {} : { target: '_blank', rel: 'noopener noreferrer sponsored' })}
    >
      {image}
      <span className="sr-only">
        {alt}: {ad.title}
        {ad.isInternal ? '' : ' (يفتح في نافذة جديدة)'}
      </span>
    </a>
  );
}

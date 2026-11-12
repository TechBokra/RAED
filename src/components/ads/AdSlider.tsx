'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

import type { PublicAd } from '@/data/site/ads';
import { transformedImageUrl } from '@/lib/integrations/cloudinary-url';

const ROTATE_MS = 6000;

/**
 * شريط الإعلانات. اعتبارات منصة للأطفال:
 *  • علامة «إعلان» ظاهرة دائمًا (حتى لو المعلن رائد نفسها).
 *  • ارتفاع ثابت بنسبة الصورة، فلا ينزلق المحتوى فيُنقر شيء بالخطأ.
 *  • يحترم prefers-reduced-motion (لا تبديل تلقائي)، ويتوقف عند المرور والتركيز.
 *  • النقر عبر /go/ad/<id> ليُعدّ على الخادم، والهدف يُقرأ من القاعدة لا من الرابط.
 *  • الظهور يُسجَّل مرة لكل إعلان في الزيارة، وعند بلوغه نصف الشاشة والتبويب ظاهر فقط (لا عدّ لما لم يره أحد).
 */

/** إشارة ظهور خفيفة: sendBeacon إن وُجد، وإلا fetch بـkeepalive. الفشل صامت (لا يؤثر على الزائر). */
function reportView(id: string, placement: string) {
  const body = JSON.stringify({ id, p: placement });
  try {
    if (navigator.sendBeacon?.('/api/ads/view', new Blob([body], { type: 'application/json' }))) {
      return;
    }
    void fetch('/api/ads/view', { method: 'POST', body, keepalive: true }).catch(() => undefined);
  } catch {
    // لا شيء
  }
}
export function AdSlider({ ads, placement }: { ads: PublicAd[]; placement: string }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const counted = useRef(new Set<string>());
  const count = ads.length;
  const active = Math.min(index, Math.max(count - 1, 0));

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? false), {
      threshold: 0.5,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const activeId = ads[active]?.id;
  useEffect(() => {
    if (!visible || !activeId || counted.current.has(activeId)) return;
    if (document.visibilityState !== 'visible') return;
    counted.current.add(activeId);
    reportView(activeId, placement);
  }, [visible, activeId, placement]);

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

  return (
    <section
      ref={rootRef}
      aria-label="إعلانات"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="relative overflow-hidden rounded-xl border border-raed-green/10 bg-raed-sand/40">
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

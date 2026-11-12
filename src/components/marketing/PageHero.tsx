import type { ReactNode } from 'react';

import { SlotImage } from '@/components/site/SlotImage';
import type { SiteImageKey } from '@/lib/site/image-slots';

type Props = {
  eyebrow?: string;
  title: string;
  lead: string;
  children?: ReactNode;
  /** مساحة صورة الترويسة + أيقونة اللوحة الزخرفية قبل رفع صورة. بدونهما تبقى الترويسة نصية متمركزة. */
  slot?: SiteImageKey;
  icon?: ReactNode;
};

/** ترويسة موحّدة للصفحات العامة الداخلية، بصورة جانبية تُدار من لوحة التحكم. */
export function PageHero({ eyebrow, title, lead, children, slot, icon }: Props) {
  const text = (
    <>
      {eyebrow ? (
        <span className="inline-block rounded-full bg-raed-orange/15 px-3.5 py-1 text-xs font-bold text-raed-orange-deep">
          {eyebrow}
        </span>
      ) : null}
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
        {title}
      </h1>
      <p
        className={`mt-4 max-w-2xl text-sm leading-relaxed text-raed-green/75 sm:text-base ${slot ? 'mx-auto lg:mx-0' : 'mx-auto'}`}
      >
        {lead}
      </p>
      {children}
    </>
  );

  if (!slot) {
    return (
      <section className="border-b border-raed-green/10 bg-white/60 pt-12 pb-12 sm:pt-16 sm:pb-14">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">{text}</div>
      </section>
    );
  }
  return (
    <section className="border-b border-raed-green/10 bg-white/60 py-10 sm:py-14">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:gap-12 lg:px-8">
        <div className="text-center lg:text-start">{text}</div>
        <SlotImage slot={slot} fallback={icon} priority className="mx-auto w-full max-w-xl" />
      </div>
    </section>
  );
}

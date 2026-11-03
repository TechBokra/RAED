import type { ReactNode } from 'react';

type Props = { eyebrow?: string; title: string; lead: string; children?: ReactNode };

/** ترويسة موحّدة للصفحات العامة الداخلية. */
export function PageHero({ eyebrow, title, lead, children }: Props) {
  return (
    <section className="border-b border-raed-green/10 bg-white/60 pt-12 pb-12 sm:pt-16 sm:pb-14">
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        {eyebrow ? (
          <span className="inline-block rounded-full bg-raed-orange/15 px-3.5 py-1 text-xs font-bold text-raed-orange">
            {eyebrow}
          </span>
        ) : null}
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-raed-green/75 sm:text-base">
          {lead}
        </p>
        {children}
      </div>
    </section>
  );
}

'use client';

import { type ReactNode, useState } from 'react';

type Props = {
  label: string;
  /** من أي عرض تظهر القائمة مفتوحة دائمًا (وتختفي الزر). */
  from: 'md' | 'lg';
  children: ReactNode;
  className?: string;
};

// أصناف ثابتة النص ليلتقطها Tailwind.
const BUTTON_HIDE = { md: 'md:hidden', lg: 'lg:hidden' } as const;
const PANEL_SHOW = { md: 'md:block', lg: 'lg:block' } as const;

/** قائمة تنقّل تُطوى على الهاتف (زر فتح/إغلاق) وتبقى مفتوحة على الشاشات الواسعة. */
export function CollapsibleNav({ label, from, children, className = '' }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between rounded-xl border border-raed-green/15 bg-white px-4 py-3 text-sm font-bold ${BUTTON_HIDE[from]}`}
      >
        <span>{label}</span>
        <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      <div className={`${open ? 'block' : 'hidden'} ${PANEL_SHOW[from]} mt-2 ${from}:mt-0`}>
        {children}
      </div>
    </div>
  );
}

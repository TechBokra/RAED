'use client';

import { useActionState } from 'react';

import { FormMessage } from '@/components/ui/FormMessage';
import { smallPrimaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';
import { SITE_SECTIONS, type SiteSections } from '@/lib/site/sections';

/** تفعيل/إيقاف أقسام وصفحات الموقع العام. */
export function SiteSectionsForm({
  action,
  initial,
}: {
  action: FormAction;
  initial: SiteSections;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="max-w-2xl space-y-4">
      <ul className="space-y-3">
        {SITE_SECTIONS.map((s) => (
          <li key={s.key}>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-raed-green/15 bg-white p-4">
              <input
                type="checkbox"
                name={s.key}
                defaultChecked={initial[s.key]}
                className="mt-1 h-4 w-4"
              />
              <span>
                <span className="block font-bold">{s.label}</span>
                <span className="block text-sm text-raed-green/70">{s.description}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <FormMessage state={state} />
      <button
        type="submit"
        disabled={pending}
        className={`${smallPrimaryButton} px-5 py-2.5 text-base`}
      >
        {pending ? 'لحظة…' : 'حفظ'}
      </button>
    </form>
  );
}

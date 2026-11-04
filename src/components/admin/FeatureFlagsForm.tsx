'use client';

import { useActionState } from 'react';

import { FormMessage } from '@/components/ui/FormMessage';
import { smallPrimaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';
import { FEATURE_FLAGS, type FeatureFlags } from '@/lib/settings/features';

type Props = { action: FormAction; initial: FeatureFlags };

/** مفاتيح الإطلاق: ما يُفتح للجمهور الآن وما يؤجَّل. */
export function FeatureFlagsForm({ action, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="max-w-xl space-y-4">
      <ul className="space-y-3">
        {FEATURE_FLAGS.map((f) => (
          <li key={f.key}>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-raed-green/15 bg-white p-4">
              <input
                type="checkbox"
                name={f.key}
                defaultChecked={initial[f.key]}
                className="mt-1 h-4 w-4"
              />
              <span>
                <span className="block font-bold">{f.label}</span>
                <span className="block text-sm text-raed-green/70">{f.description}</span>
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
        {pending ? 'لحظة…' : 'حفظ المفاتيح'}
      </button>
    </form>
  );
}

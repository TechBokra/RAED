'use client';

import { useActionState, useState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { compactInputClass, smallPrimaryButton } from '@/components/ui/styles';
import type { SwapOption } from '@/data/sessions/session-adaptation';
import type { FormAction } from '@/lib/result';

/** المدرب يقترح بديلًا من المنهج نفسه والمحور نفسه. الاختيار يشرح أثره (استبدال أو تبديل) والسبب إلزامي. */
export function SwapRequestForm({
  action,
  sessionId,
  options,
}: {
  action: FormAction;
  sessionId: string;
  options: SwapOption[];
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [target, setTarget] = useState('');
  const chosen = options.find((o) => o.id === target);
  const selectId = `swap-target-${sessionId}`;
  const reasonId = `swap-reason-${sessionId}`;
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="sessionId" value={sessionId} />
      <label htmlFor={selectId} className="block text-sm font-semibold">
        الجلسة البديلة
      </label>
      <select
        id={selectId}
        name="targetId"
        required
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        className={compactInputClass}
      >
        <option value="">اختر جلسة…</option>
        {options.map((o) => (
          <option key={o.id} value={o.id} disabled={o.disabled}>
            {`${o.position}. ${o.title}`}
          </option>
        ))}
      </select>
      {chosen ? (
        <p className="rounded-lg bg-raed-sand/50 px-3 py-2 text-xs">
          <span className="font-semibold">{chosen.hint}.</span> هدفها: {chosen.mainGoal}
        </p>
      ) : null}
      <label htmlFor={reasonId} className="block text-sm font-semibold">
        السبب التربوي (يراه ولي الأمر)
      </label>
      <textarea
        id={reasonId}
        name="reason"
        rows={2}
        required
        minLength={3}
        maxLength={500}
        className={compactInputClass}
      />
      <button
        type="submit"
        disabled={pending || options.length === 0}
        className={smallPrimaryButton}
      >
        {pending ? 'لحظة…' : 'أرسل الاقتراح للمشرف'}
      </button>
      <InlineMessage state={state} />
    </form>
  );
}

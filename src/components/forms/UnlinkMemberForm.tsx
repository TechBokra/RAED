'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { compactInputClass, smallSecondaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = { action: FormAction; memberId: string };

/** فك ربط مستخدم بولي أمره (الإدارة): سبب إلزامي وتأكيد قبل التنفيذ. */
export function UnlinkMemberForm({ action, memberId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form
      action={formAction}
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        if (!window.confirm('سيُفصل حساب المستخدم عن ولي أمره ويعود لمرحلة الكود. متابعة؟')) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="memberId" value={memberId} />
      <input
        name="reason"
        type="text"
        required
        minLength={3}
        maxLength={300}
        placeholder="سبب فك الربط"
        aria-label="سبب فك الربط"
        className={`${compactInputClass} w-56`}
      />
      <button type="submit" disabled={pending} className={smallSecondaryButton}>
        {pending ? 'لحظة…' : 'فك الربط'}
      </button>
      <InlineMessage state={state} />
    </form>
  );
}

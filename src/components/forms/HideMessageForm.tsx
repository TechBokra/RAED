'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { smallSecondaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = { action: FormAction; kind: 'coach' | 'trainer'; id: string; hidden: boolean };

/** زر إخفاء/إظهار رسالة للإدارة. */
export function HideMessageForm({ action, kind, id, hidden }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form
      action={formAction}
      className="flex items-center gap-2"
      onSubmit={(e) => {
        if (!hidden && !window.confirm('ستختفي الرسالة عن أصحابها. متابعة؟')) e.preventDefault();
      }}
    >
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="hidden" value={hidden ? 'false' : 'true'} />
      <button type="submit" disabled={pending} className={smallSecondaryButton}>
        {hidden ? 'إظهار' : 'إخفاء'}
      </button>
      <InlineMessage state={state} />
    </form>
  );
}

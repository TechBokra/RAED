'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useEffect } from 'react';

import { bookWorkshopAction } from '@/actions/workshop-booking';
import { InlineMessage } from '@/components/ui/FormMessage';
import { smallPrimaryButton } from '@/components/ui/styles';

/** حجز المقعد الذي وافق عليه ولي الأمر ثم الانتقال لصفحة الحجوزات لإكمال الدفع. */
export function BookApprovedButton({ sessionId, childId }: { sessionId: string; childId: string }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(bookWorkshopAction, null);
  useEffect(() => {
    if (state?.success) router.push('/account/workshops');
  }, [state, router]);
  return (
    <form action={formAction} className="space-y-1.5">
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="childId" value={childId} />
      <button type="submit" disabled={pending} className={smallPrimaryButton}>
        {pending ? 'لحظة…' : 'احجز المقعد وأكمل الدفع'}
      </button>
      <InlineMessage state={state} size="sm" />
    </form>
  );
}

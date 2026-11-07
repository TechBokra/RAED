'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { secondaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

/** زر الدفع ببوابة XPay لقسط. لا يظهر إلا حين تكون البوابة مفعّلة (تقرر الصفحة ذلك من الخادم). */
export function GatewayPayButton({
  action,
  installmentId,
}: {
  action: FormAction;
  installmentId: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-1">
      <input type="hidden" name="installmentId" value={installmentId} />
      <button type="submit" disabled={pending} className={secondaryButton}>
        {pending ? 'جارٍ فتح صفحة الدفع…' : 'ادفع إلكترونيًا'}
      </button>
      <InlineMessage state={state} size="sm" />
    </form>
  );
}

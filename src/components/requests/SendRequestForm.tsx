'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import { FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { ActionState } from '@/lib/result';

type Props = {
  action: (
    prev: ActionState<{ message: string; sent: true }>,
    formData: FormData,
  ) => Promise<ActionState<{ message: string; sent: true }>>;
  kind: 'plan' | 'workshop';
  /** معرّف الباقة (للباقة) أو الموعد (للورشة). */
  targetId: string;
};

/** ملاحظة اختيارية ثم إرسال الطلب لولي الأمر. بعد النجاح يُخفى النموذج ويظهر رابط المتابعة. */
export function SendRequestForm({ action, kind, targetId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);

  if (state?.success) {
    return (
      <div className="space-y-3">
        <FormMessage state={state} />
        <Link
          href="/student/requests"
          className="text-sm font-bold text-raed-orange hover:underline"
        >
          متابعة طلباتي
        </Link>
      </div>
    );
  }
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name={kind === 'plan' ? 'planId' : 'sessionId'} value={targetId} />
      <label className="block text-sm font-semibold">
        رسالة لولي أمرك (اختياري)
        <textarea
          name="note"
          rows={3}
          maxLength={300}
          placeholder="لماذا تحب هذا الطلب؟"
          className={`${inputClass} mt-1`}
        />
      </label>
      <p className="text-xs text-raed-green/70">
        يصل الطلب إلى ولي أمرك ليوافق عليه. هو من يكمل الاشتراك والدفع، ولا يُخصم شيء منك.
      </p>
      <FormMessage state={state} showFieldErrors />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : 'أرسل الطلب لولي أمري'}
      </button>
    </form>
  );
}

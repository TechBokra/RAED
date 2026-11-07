'use client';

import { useActionState } from 'react';

import { FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  kind: 'plan' | 'workshop';
  /** معرّف الباقة (للباقة) أو الموعد (للورشة). */
  targetId: string;
};

/** ملاحظة اختيارية ثم إرسال الطلب لولي الأمر. النجاح ينقل الطالب لقائمة طلباته (إعادة توجيه من الإجراء). */
export function SendRequestForm({ action, kind, targetId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);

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

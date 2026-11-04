'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import {
  compactInputClass,
  smallPrimaryButton,
  smallSecondaryButton,
} from '@/components/ui/styles';
import type { DataRequestStatus } from '@/lib/privacy/schemas';
import type { AdminPayload, FormAction } from '@/lib/result';

type Props = { requestId: string; status: DataRequestStatus; action: FormAction<AdminPayload> };

/** قرارات الطلب: قيد المراجعة، مكتمل (بعد التنفيذ الفعلي خارج هذه الصفحة)، رفض بسبب. */
export function DataRequestActions({ requestId, status, action }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  if (status === 'completed' || status === 'rejected') return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {status === 'open' ? (
          <form action={formAction}>
            <input type="hidden" name="requestId" value={requestId} />
            <input type="hidden" name="status" value="in_review" />
            <button type="submit" disabled={pending} className={smallSecondaryButton}>
              نقل إلى قيد المراجعة
            </button>
          </form>
        ) : null}
        <form
          action={formAction}
          onSubmit={(e) => {
            if (!window.confirm('هل نفّذتَ الحذف/التصدير فعلًا؟ سيُبلَّغ ولي الأمر باكتمال طلبه.'))
              e.preventDefault();
          }}
        >
          <input type="hidden" name="requestId" value={requestId} />
          <input type="hidden" name="status" value="completed" />
          <button type="submit" disabled={pending} className={smallPrimaryButton}>
            تم التنفيذ
          </button>
        </form>
      </div>
      <form action={formAction} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="requestId" value={requestId} />
        <input type="hidden" name="status" value="rejected" />
        <label className="min-w-0 flex-1 text-xs font-semibold">
          سبب الرفض (يصل لولي الأمر)
          <input name="note" maxLength={1000} required className={`${compactInputClass} mt-1`} />
        </label>
        <button type="submit" disabled={pending} className={smallSecondaryButton}>
          رفض الطلب
        </button>
      </form>
      <InlineMessage state={state} size="sm" />
    </div>
  );
}

'use client';

import { useActionState } from 'react';

import { CredentialsBox } from '@/components/admin/CredentialsBox';
import { InlineMessage } from '@/components/ui/FormMessage';
import {
  compactInputClass,
  smallPrimaryButton,
  smallSecondaryButton,
} from '@/components/ui/styles';
import type { RequestStatus } from '@/lib/join-requests/schemas';
import type { AdminPayload, FormAction } from '@/lib/result';

type Props = {
  requestId: string;
  status: RequestStatus;
  acceptAction: FormAction<AdminPayload>;
  reviewAction: FormAction<AdminPayload>;
};

/**
 * إجراءات طلب واحد: قبول (ينشئ الحساب ويجهّز واتساب)، قيد المراجعة، رفض بسبب.
 * الحالة تبقى في هذا المكوّن بعد إعادة تحميل القائمة، فتظل بيانات الدخول ظاهرة حتى تُرسَل.
 */
export function JoinRequestActions({ requestId, status, acceptAction, reviewAction }: Props) {
  const [accepted, acceptForm, accepting] = useActionState(acceptAction, null);
  const [reviewed, reviewForm, reviewing] = useActionState(reviewAction, null);
  const credentials = accepted && accepted.success ? accepted.data.credentials : undefined;
  const open = status === 'new' || status === 'reviewing';
  const busy = accepting || reviewing;

  return (
    <div className="space-y-3">
      {open && !credentials ? (
        <div className="flex flex-wrap items-start gap-2">
          <form
            action={acceptForm}
            onSubmit={(e) => {
              if (!window.confirm('قبول الطلب وإنشاء حساب المدرب بسر مؤقت؟')) e.preventDefault();
            }}
          >
            <input type="hidden" name="requestId" value={requestId} />
            <button type="submit" disabled={busy} className={smallPrimaryButton}>
              {accepting ? 'لحظة…' : 'قبول وتجهيز بيانات الدخول'}
            </button>
          </form>
          {status === 'new' ? (
            <form action={reviewForm}>
              <input type="hidden" name="requestId" value={requestId} />
              <input type="hidden" name="status" value="reviewing" />
              <button type="submit" disabled={busy} className={smallSecondaryButton}>
                نقل إلى قيد المراجعة
              </button>
            </form>
          ) : null}
        </div>
      ) : null}

      {open && !credentials ? (
        <form action={reviewForm} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="requestId" value={requestId} />
          <input type="hidden" name="status" value="rejected" />
          <label className="min-w-0 flex-1 text-xs font-semibold">
            سبب الرفض
            <input
              name="note"
              maxLength={500}
              required
              className={`${compactInputClass} mt-1`}
              placeholder="يُحفظ ملاحظة داخلية"
            />
          </label>
          <button type="submit" disabled={busy} className={smallSecondaryButton}>
            رفض الطلب
          </button>
        </form>
      ) : null}

      <InlineMessage state={accepted} size="sm" />
      <InlineMessage state={reviewed} size="sm" />
      {credentials ? <CredentialsBox credentials={credentials} /> : null}
    </div>
  );
}

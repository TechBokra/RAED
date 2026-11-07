'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { cardClass, primaryButton, secondaryButton } from '@/components/ui/styles';
import { recordingNotice } from '@/lib/recording/policy';
import type { FormAction } from '@/lib/result';

/** حالة موافقة تسجيل الجلسات لاشتراك، مع منحها أو سحبها. يظهر فقط حين يكون التسجيل مفتوحًا. */
export function RecordingConsentCard({
  action,
  enrollmentId,
  retentionDays,
  consented,
}: {
  action: FormAction;
  enrollmentId: string;
  retentionDays: number;
  consented: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <section aria-label="تسجيل الجلسات" className={`space-y-3 ${cardClass}`}>
      <h2 className="font-bold">تسجيل الجلسات</h2>
      <p className="text-sm text-raed-green/80">{recordingNotice(retentionDays)}</p>
      <p role="status" className="text-sm font-semibold">
        {consented
          ? 'موافقتك مسجّلة: ستُسجَّل جلسات هذا الاشتراك.'
          : 'لا توجد موافقة: جلسات هذا الاشتراك غير مسجّلة.'}
      </p>
      <form action={formAction} className="space-y-1">
        <input type="hidden" name="enrollmentId" value={enrollmentId} />
        <input type="hidden" name="grant" value={consented ? 'false' : 'true'} />
        <button
          type="submit"
          disabled={pending}
          className={consented ? secondaryButton : primaryButton}
        >
          {pending ? 'لحظة…' : consented ? 'سحب الموافقة' : 'أوافق على تسجيل الجلسات'}
        </button>
        <InlineMessage state={state} size="sm" />
      </form>
    </section>
  );
}

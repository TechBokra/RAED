'use client';

import { useActionState, useEffect, useRef } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  enrollmentId: string;
  /** ولي الأمر فقط يستطيع اختيار «طلب لقاء». */
  allowMeetingRequest: boolean;
};

/** إرسال رسالة (أو طلب لقاء) في محادثة الاشتراك. يُفرَّغ الحقل بعد النجاح. */
export function TrainerMessageForm({ action, enrollmentId, allowMeetingRequest }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  const err = state && !state.success ? state : null;
  const bodyError = err?.field === 'body' ? err.error : null;
  const id = `msg-${enrollmentId}`;

  useEffect(() => {
    if (state?.success) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-3" noValidate>
      <input type="hidden" name="enrollmentId" value={enrollmentId} />
      <Field
        id={id}
        label="رسالتك"
        hint="التواصل داخل المنصة فقط: لا تضع أرقام هاتف أو روابط أو حسابات تواصل."
        error={bodyError}
      >
        <textarea
          {...fieldProps(id, bodyError)}
          name="body"
          rows={4}
          maxLength={1000}
          required
          className={inputClass}
        />
      </Field>
      {allowMeetingRequest ? (
        <fieldset className="flex flex-wrap gap-4 text-sm">
          <legend className="sr-only">نوع الرسالة</legend>
          <label className="flex items-center gap-2">
            <input type="radio" name="kind" value="message" defaultChecked /> رسالة
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="kind" value="meeting_request" /> طلب لقاء مع المدرب
          </label>
        </fieldset>
      ) : (
        <input type="hidden" name="kind" value="message" />
      )}
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : 'إرسال'}
      </button>
    </form>
  );
}

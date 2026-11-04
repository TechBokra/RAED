'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { compactInputClass, smallPrimaryButton } from '@/components/ui/styles';
import type { PipelineStatus, PipelineStepKey } from '@/lib/instructor/pipeline';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  instructorId: string;
  step: PipelineStepKey;
  label: string;
  isTest: boolean;
  current: { status: PipelineStatus; score: number | null; note: string | null };
};

/** تسجيل نتيجة مرحلة واحدة: النتيجة + الدرجة (للاختبارين) + ملاحظة قصيرة. الترتيب والحد تفرضهما القاعدة. */
export function TrainerStepForm({ action, instructorId, step, label, isTest, current }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const id = `${instructorId}-${step}`;

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="instructorId" value={instructorId} />
      <input type="hidden" name="step" value={step} />
      <div>
        <label htmlFor={`st-${id}`} className="mb-1 block text-xs font-semibold">
          نتيجة «{label}»
        </label>
        <select
          id={`st-${id}`}
          name="status"
          defaultValue={current.status}
          className={`${compactInputClass} w-auto`}
        >
          <option value="passed">اجتاز</option>
          <option value="failed">لم يجتز</option>
          <option value="pending">إعادة فتح</option>
        </select>
      </div>
      {isTest ? (
        <div>
          <label htmlFor={`sc-${id}`} className="mb-1 block text-xs font-semibold">
            الدرجة (0–100)
          </label>
          <input
            id={`sc-${id}`}
            name="score"
            type="number"
            min={0}
            max={100}
            inputMode="numeric"
            defaultValue={current.score ?? ''}
            className={`${compactInputClass} w-24`}
          />
        </div>
      ) : null}
      <div className="min-w-40 flex-1">
        <label htmlFor={`nt-${id}`} className="mb-1 block text-xs font-semibold">
          ملاحظة (اختياري)
        </label>
        <input
          id={`nt-${id}`}
          name="note"
          type="text"
          maxLength={500}
          defaultValue={current.note ?? ''}
          className={compactInputClass}
        />
      </div>
      <button type="submit" disabled={pending} className={smallPrimaryButton}>
        {pending ? 'لحظة…' : 'تسجيل'}
      </button>
      <InlineMessage state={state} />
    </form>
  );
}

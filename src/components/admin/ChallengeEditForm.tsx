'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { AdminPayload, FormAction } from '@/lib/result';

export type ChallengeEditItem = {
  id: string;
  type: string;
  prompt: string;
  options: Array<{ id: string; label: string }>;
  correctId: string | null;
  explanation: string | null;
  difficulty: number;
};

/**
 * تعديل تحدٍّ: النص والخيارات والإجابة الصحيحة والشرح والصعوبة.
 * ما سبق إسناده لطفل يرفض القاعدة تعديل نصه وخياراته (يُعدَّل شرحه وصعوبته فقط).
 */
export function ChallengeEditForm({
  item,
  action,
}: {
  item: ChallengeEditItem;
  action: FormAction<AdminPayload>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const isSequence = item.type === 'sequence';
  const pid = `prompt-${item.id}`;
  return (
    <details className="rounded-lg border border-raed-green/15 bg-white p-3">
      <summary className="cursor-pointer text-sm font-semibold">تعديل التحدي</summary>
      <form action={formAction} className="mt-3 space-y-3">
        <input type="hidden" name="itemId" value={item.id} />
        <div>
          <label htmlFor={pid} className="mb-1 block text-xs font-semibold">
            نص التحدي
          </label>
          <textarea
            id={pid}
            name="prompt"
            defaultValue={item.prompt}
            maxLength={1000}
            rows={3}
            className={inputClass}
          />
        </div>
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold">
            الخيارات{isSequence ? '' : ' (حدّد الإجابة الصحيحة)'}
          </legend>
          {item.options.map((o) => (
            <div key={o.id} className="flex items-center gap-2">
              {isSequence ? null : (
                <input
                  type="radio"
                  name="correct"
                  value={o.id}
                  defaultChecked={o.id === item.correctId}
                  aria-label="الإجابة الصحيحة"
                />
              )}
              <input
                name={`opt_${o.id}`}
                defaultValue={o.label}
                maxLength={200}
                aria-label="نص الخيار"
                className={inputClass}
              />
            </div>
          ))}
        </fieldset>
        <div>
          <label htmlFor={`exp-${item.id}`} className="mb-1 block text-xs font-semibold">
            الشرح بعد الإجابة (اختياري)
          </label>
          <textarea
            id={`exp-${item.id}`}
            name="explanation"
            defaultValue={item.explanation ?? ''}
            maxLength={1000}
            rows={2}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={`diff-${item.id}`} className="mb-1 block text-xs font-semibold">
            الصعوبة
          </label>
          <select
            id={`diff-${item.id}`}
            name="difficulty"
            defaultValue={String(item.difficulty)}
            className={inputClass}
          >
            <option value="1">1 — سهل</option>
            <option value="2">2 — متوسط</option>
            <option value="3">3 — صعب</option>
          </select>
        </div>
        <InlineMessage state={state} />
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'لحظة…' : 'حفظ التعديل'}
        </button>
      </form>
    </details>
  );
}

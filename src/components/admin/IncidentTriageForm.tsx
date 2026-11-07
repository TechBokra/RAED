'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { compactInputClass, smallPrimaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';
import {
  REFERRAL_LEVEL_INFO,
  REFERRAL_LEVELS,
  type ReferralLevel,
} from '@/lib/safeguarding/policy';

type Props = {
  action: FormAction;
  incidentId: string;
  currentLevel: ReferralLevel | null;
  guardianInformed: boolean;
};

/** تصنيف البلاغ بدرجة إحالة وتوثيق ماذا فُعل. كل حفظ يُضاف إلى سجل الملاحظات ولا يمحو ما قبله. */
export function IncidentTriageForm({ action, incidentId, currentLevel, guardianInformed }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const levelId = `tri-level-${incidentId}`;
  const noteId = `tri-note-${incidentId}`;

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="incidentId" value={incidentId} />
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor={levelId} className="mb-1 block text-xs font-semibold">
            درجة الإحالة
          </label>
          <select
            id={levelId}
            name="level"
            defaultValue={currentLevel ?? ''}
            required
            className={compactInputClass}
          >
            <option value="" disabled>
              — اختر —
            </option>
            {REFERRAL_LEVELS.map((l) => (
              <option key={l} value={l}>
                {REFERRAL_LEVEL_INFO[l].label}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[14rem] flex-1">
          <label htmlFor={noteId} className="mb-1 block text-xs font-semibold">
            ماذا فعلت ولمن أحلت (إلزامي للنفسية والوشيكة)
          </label>
          <input
            id={noteId}
            name="note"
            type="text"
            maxLength={2000}
            className={compactInputClass}
          />
        </div>
        {guardianInformed ? null : (
          <label className="flex items-center gap-2 text-xs font-semibold">
            <input type="checkbox" name="informGuardian" value="true" />
            أبلِغ ولي الأمر الآن
          </label>
        )}
        <button type="submit" disabled={pending} className={smallPrimaryButton}>
          {pending ? 'لحظة…' : 'حفظ التصنيف'}
        </button>
      </div>
      <InlineMessage state={state} />
    </form>
  );
}

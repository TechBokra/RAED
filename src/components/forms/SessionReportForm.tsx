'use client';

import { useActionState, useState } from 'react';
import type { ReportFormState } from '@/actions/instructor';
import { OBJECTIVES_LABELS, PARTICIPATION_LABELS } from '@/lib/instructor/schemas';

type Props = {
  action: (prev: ReportFormState, formData: FormData) => Promise<ReportFormState>;
  sessionId: string;
};

const areaClass =
  'w-full rounded-xl border border-raed-green/20 bg-white px-4 py-3 text-sm outline-none focus:border-raed-orange focus:ring-2 focus:ring-raed-orange/30';

export function SessionReportForm({ action, sessionId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [attendance, setAttendance] = useState<'present' | 'absent' | ''>('');
  const error = state && !state.success ? state : null;
  const fieldError = (n: string) => (error?.field === n ? error.error : null);

  return (
    <form action={formAction} className="space-y-6" noValidate>
      <input type="hidden" name="sessionId" value={sessionId} />

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-semibold">حضور الطفل</legend>
        {(
          [
            ['present', 'حضر الجلسة'],
            ['absent', 'لم يحضر'],
          ] as const
        ).map(([v, l]) => (
          <label key={v} className="flex items-center gap-2">
            <input
              type="radio"
              name="attendance"
              value={v}
              onChange={() => setAttendance(v)}
              required
            />
            <span>{l}</span>
          </label>
        ))}
        {fieldError('attendance') ? (
          <p className="text-sm text-red-600">{fieldError('attendance')}</p>
        ) : null}
      </fieldset>

      {attendance === 'present' ? (
        <>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">مستوى التفاعل</legend>
            <div className="flex flex-wrap gap-4">
              {PARTICIPATION_LABELS.map((label, i) => (
                <label key={label} className="flex items-center gap-1.5 text-sm">
                  <input type="radio" name="participation" value={i + 1} />
                  <span className="tabular-nums">{i + 1}</span> · {label}
                </label>
              ))}
            </div>
            {fieldError('participation') ? (
              <p className="text-sm text-red-600">{fieldError('participation')}</p>
            ) : null}
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">تحقق أهداف الجلسة</legend>
            {Object.entries(OBJECTIVES_LABELS).map(([v, l]) => (
              <label key={v} className="flex items-center gap-2 text-sm">
                <input type="radio" name="objectivesMet" value={v} />
                <span>{l}</span>
              </label>
            ))}
            {fieldError('objectivesMet') ? (
              <p className="text-sm text-red-600">{fieldError('objectivesMet')}</p>
            ) : null}
          </fieldset>
        </>
      ) : null}

      <div>
        <label htmlFor="summary" className="mb-1.5 block text-sm font-semibold">
          ملخص الجلسة (لولي الأمر)
        </label>
        <textarea id="summary" name="summary" rows={4} maxLength={4000} className={areaClass} />
        <p className="mt-1 text-xs text-raed-green/70">
          اكتب ما تدرّب عليه الطفل وما أنجزه بلغة إيجابية ومهذبة. بلا تشخيصات ولا مصطلحات علاجية.
        </p>
        {fieldError('summary') ? (
          <p className="text-sm text-red-600">{fieldError('summary')}</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="homeRecommendation" className="mb-1.5 block text-sm font-semibold">
          توصية للمنزل
        </label>
        <textarea
          id="homeRecommendation"
          name="homeRecommendation"
          rows={3}
          maxLength={2000}
          className={areaClass}
        />
        {fieldError('homeRecommendation') ? (
          <p className="text-sm text-red-600">{fieldError('homeRecommendation')}</p>
        ) : null}
      </div>

      <p className="rounded-xl bg-raed-orange-light px-4 py-3 text-sm">
        أي مؤشر على أذى أو قلق شديد على الطفل يُبلَّغ فورًا للإدارة، ولا يُدوَّن في التقرير فقط.
      </p>

      {error && !error.field ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error.error}
        </p>
      ) : null}
      {state && state.success ? (
        <p role="status" className="rounded-xl bg-raed-sand px-4 py-3 text-sm">
          {state.data.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-raed-orange px-4 py-3 font-bold text-white hover:bg-raed-orange-hover disabled:opacity-60"
      >
        {pending ? 'لحظة…' : 'إرسال التقرير'}
      </button>
    </form>
  );
}

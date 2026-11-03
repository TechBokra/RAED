'use client';

import { useActionState } from 'react';
import type { EnrollFormState } from '@/actions/enrollment';
import { WEEKDAYS } from '@/lib/enrollment/schemas';
import { formatEgp } from '@/lib/format';

type Plan = {
  id: string;
  name: string;
  sessionsCount: number;
  durationMonths: number;
  priceTotal: number;
};

type Props = {
  action: (prev: EnrollFormState, formData: FormData) => Promise<EnrollFormState>;
  childId: string;
  plans: Plan[];
};

const inputClass =
  'w-full rounded-xl border border-raed-green/20 bg-white px-4 py-3 text-raed-green outline-none transition focus:border-raed-orange focus:ring-2 focus:ring-raed-orange/30';

export function EnrollForm({ action, childId, plans }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const error = state && !state.success ? state : null;

  return (
    <form action={formAction} className="space-y-6" noValidate>
      <input type="hidden" name="childId" value={childId} />

      <fieldset className="space-y-3">
        <legend className="mb-1 text-sm font-semibold">الخطة</legend>
        {plans.map((p) => (
          <label
            key={p.id}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-raed-green/15 bg-white p-4 hover:border-raed-orange/40"
          >
            <input type="radio" name="planId" value={p.id} className="mt-1" required />
            <span>
              <span className="block font-bold">{p.name}</span>
              <span className="block text-sm text-raed-green/70">
                <span className="tabular-nums">{p.sessionsCount}</span> جلسة ·{' '}
                <span className="tabular-nums">{formatEgp(p.priceTotal)}</span>
              </span>
            </span>
          </label>
        ))}
        {error?.field === 'planId' ? <p className="text-sm text-red-600">{error.error}</p> : null}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="day" className="mb-1.5 block text-sm font-semibold">
            اليوم المفضل للجلسة الأسبوعية
          </label>
          <select id="day" name="day" defaultValue="" required className={inputClass}>
            <option value="" disabled>
              اختر اليوم
            </option>
            {WEEKDAYS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
          {error?.field === 'day' ? (
            <p className="mt-1 text-sm text-red-600">{error.error}</p>
          ) : null}
        </div>
        <div>
          <label htmlFor="time" className="mb-1.5 block text-sm font-semibold">
            الوقت المفضل (بتوقيت القاهرة)
          </label>
          <input
            id="time"
            name="time"
            type="time"
            dir="ltr"
            required
            className={`${inputClass} text-start`}
          />
          {error?.field === 'time' ? (
            <p className="mt-1 text-sm text-red-600">{error.error}</p>
          ) : null}
        </div>
      </div>
      <div>
        <label htmlFor="discountCode" className="mb-1.5 block text-sm font-semibold">
          كود الخصم (اختياري)
        </label>
        <input
          id="discountCode"
          name="discountCode"
          type="text"
          dir="ltr"
          autoComplete="off"
          maxLength={32}
          className={`${inputClass} text-start uppercase`}
        />
        {error?.field === 'discountCode' ? (
          <p className="mt-1 text-sm text-red-600">{error.error}</p>
        ) : null}
      </div>
      <p className="text-xs text-raed-green/70">
        هذا موعد مفضّل. نؤكد الموعد النهائي مع المدرب بعد تأكيد الدفع.
      </p>

      {error && !error.field ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-raed-orange px-4 py-3 font-bold text-white transition hover:bg-raed-orange-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? 'لحظة…' : 'متابعة إلى الدفع'}
      </button>
    </form>
  );
}

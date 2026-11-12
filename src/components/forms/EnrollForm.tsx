'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import { inputClass } from '@/components/ui/styles';
import { WEEKDAYS } from '@/lib/enrollment/schemas';
import type { InstallmentScheme } from '@/lib/finance/model';
import { formatEgp } from '@/lib/format';
import { CONSENT_ITEMS, GUARDIAN_AUTHORITY_TEXT } from '@/lib/legal/consent';
import { consentLabel } from '@/lib/recording/policy';
import type { FormAction } from '@/lib/result';

type Plan = {
  id: string;
  name: string;
  sessionsCount: number;
  durationMonths: number;
  priceTotal: number;
};

type Props = {
  action: FormAction;
  childId: string;
  plans: Plan[];
  /** خطة محددة مسبقًا (من رابط الباقات أو موافقة على طلب ابن). */
  defaultPlanId?: string | undefined;
  /** نماذج الأقساط المتاحة الآن (فارغة = الدفع الكامل فقط). */
  schemes?: InstallmentScheme[];
  /** لم يوافق الولي بعد على النسخة الحالية من الشروط والسياسات. */
  needsConsent?: boolean;
  /** تسجيل الجلسات مفتوح: مدة الحفظ بالأيام، فيظهر مربع الموافقة. null = مغلق. */
  recordingDays?: number | null;
};

export function EnrollForm({
  action,
  childId,
  plans,
  defaultPlanId,
  schemes = [],
  needsConsent = false,
  recordingDays = null,
}: Props) {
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
            <input
              type="radio"
              name="planId"
              value={p.id}
              defaultChecked={p.id === defaultPlanId}
              className="mt-1"
              required
            />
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

      {schemes.length > 0 ? (
        <fieldset className="space-y-3">
          <legend className="mb-1 text-sm font-semibold">طريقة الدفع</legend>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-raed-green/15 bg-white p-4 hover:border-raed-orange/40">
            <input type="radio" name="schemeId" value="" defaultChecked className="mt-1" />
            <span className="font-bold">دفعة واحدة</span>
          </label>
          {schemes.map((sch) => (
            <label
              key={sch.id}
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-raed-green/15 bg-white p-4 hover:border-raed-orange/40"
            >
              <input type="radio" name="schemeId" value={sch.id} className="mt-1" />
              <span>
                <span className="block font-bold">{sch.name}</span>
                <span className="block text-sm text-raed-green/70">
                  {sch.percents.map((p) => `${p}%`).join(' ← ')} · القسط الأول الآن ثم كل{' '}
                  <span className="tabular-nums">{sch.intervalDays}</span> يومًا
                </span>
              </span>
            </label>
          ))}
          {error?.field === 'schemeId' ? (
            <p className="text-sm text-red-600">{error.error}</p>
          ) : null}
        </fieldset>
      ) : null}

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

      {needsConsent ? (
        <div className="rounded-xl border border-raed-green/15 bg-white p-4">
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" name="consent" required className="mt-1" />
            <span>
              قرأتُ ووافقتُ على{' '}
              {CONSENT_ITEMS.map((c, i) => (
                <span key={c.kind}>
                  {i > 0 ? (i === CONSENT_ITEMS.length - 1 ? ' و' : '، ') : ''}
                  <Link
                    href={c.href}
                    target="_blank"
                    rel="noopener"
                    className="font-semibold underline"
                  >
                    {c.label}
                  </Link>
                </span>
              ))}
              . {GUARDIAN_AUTHORITY_TEXT}
            </span>
          </label>
          {error?.field === 'consent' ? (
            <p className="mt-2 text-sm text-red-600">{error.error}</p>
          ) : null}
        </div>
      ) : null}

      {recordingDays ? (
        <div className="rounded-xl border border-raed-green/15 bg-white p-4">
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" name="recordingConsent" required className="mt-1" />
            <span>{consentLabel(recordingDays)}</span>
          </label>
          {error?.field === 'recordingConsent' ? (
            <p className="mt-2 text-sm text-red-600">{error.error}</p>
          ) : null}
        </div>
      ) : null}

      {error && !error.field ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-raed-orange px-4 py-3 font-bold text-raed-green transition hover:bg-raed-orange/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? 'لحظة…' : 'متابعة إلى الدفع'}
      </button>
    </form>
  );
}

'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { ActionState, FormAction } from '@/lib/result';

type Preview = { message: string; code: string; name: string; age: number };

type Props = {
  previewAction: FormAction<Preview>;
  redeemAction: FormAction;
};

/** ربط ابن بكوده: يكتب الكود، يعاين الاسم والعمر، ثم يؤكد. */
export function LinkMemberForm({ previewAction, redeemAction }: Props) {
  const [preview, previewForm, previewPending] = useActionState(previewAction, null);
  const [redeemed, redeemForm, redeemPending] = useActionState<ActionState, FormData>(
    redeemAction,
    null,
  );
  const previewOk = preview?.success ? preview.data : null;
  const err = preview && !preview.success ? preview : null;
  const codeError = err?.field === 'code' ? err.error : null;

  if (redeemed?.success) {
    return (
      <p role="status" className="rounded-xl bg-raed-sand/60 px-4 py-4 font-semibold">
        {redeemed.data.message}
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <form action={previewForm} className="space-y-3" noValidate>
        <Field
          id="code"
          label="كود الربط"
          hint="8 رموز يعرضها لك ابنك في صفحته بعد تسجيل دخوله."
          error={codeError}
        >
          <input
            {...fieldProps('code', codeError)}
            type="text"
            dir="ltr"
            autoComplete="off"
            autoCapitalize="characters"
            maxLength={12}
            required
            className={`${inputClass} text-start font-mono tracking-widest`}
          />
        </Field>
        {err && !codeError ? <FormMessage state={preview} /> : null}
        <button type="submit" disabled={previewPending} className={primaryButton}>
          {previewPending ? 'لحظة…' : 'عرض صاحب الكود'}
        </button>
      </form>

      {previewOk ? (
        <form
          action={redeemForm}
          className="space-y-3 rounded-2xl border border-raed-orange/40 bg-white p-4"
        >
          <input type="hidden" name="code" value={previewOk.code} />
          <p className="font-semibold">
            {previewOk.name} — {previewOk.age} سنة
          </p>
          <p className="text-sm leading-7 text-raed-green/80">
            بالتأكيد يصبح هذا الحساب تحت مسؤوليتك: تشترك له وتدفع وتتابع تقدّمه وتقاريره، وتتواصل مع
            مدربه من حسابك.
          </p>
          <FormMessage state={redeemed} />
          <button type="submit" disabled={redeemPending} className={primaryButton}>
            {redeemPending ? 'لحظة…' : 'نعم، هذا ابني — أكّد الربط'}
          </button>
        </form>
      ) : null}
    </div>
  );
}

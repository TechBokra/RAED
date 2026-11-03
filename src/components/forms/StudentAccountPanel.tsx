'use client';

import { useActionState } from 'react';
import type { StudentAccountState } from '@/actions/student-accounts';

type Props = {
  childId: string;
  childName: string;
  hasAccount: boolean;
  createAction: (prev: StudentAccountState, formData: FormData) => Promise<StudentAccountState>;
  resetAction: (prev: StudentAccountState, formData: FormData) => Promise<StudentAccountState>;
};

/** إنشاء حساب الطفل أو إعادة تعيين سره. بيانات الدخول تُعرض مرة واحدة ولا تُحفَظ في أي مكان. */
export function StudentAccountPanel({
  childId,
  childName,
  hasAccount,
  createAction,
  resetAction,
}: Props) {
  const [created, createForm, creating] = useActionState(createAction, null);
  const [reset, resetForm, resetting] = useActionState(resetAction, null);

  const state = reset ?? created;
  const credentials = state && state.success ? state.data : null;
  const error = state && !state.success ? state.error : null;

  return (
    <div className="space-y-3 rounded-xl bg-raed-cream/60 p-4">
      <p className="font-semibold">{childName}</p>

      {!hasAccount && !credentials ? (
        <form action={createForm}>
          <input type="hidden" name="childId" value={childId} />
          <button
            type="submit"
            disabled={creating}
            className="rounded-lg bg-raed-green px-3 py-1.5 text-sm font-semibold text-white hover:bg-raed-green-light disabled:opacity-50"
          >
            {creating ? 'لحظة…' : 'إنشاء حساب دخول للطفل'}
          </button>
        </form>
      ) : null}

      {hasAccount || credentials ? (
        <form
          action={resetForm}
          onSubmit={(e) => {
            if (!window.confirm('إنشاء سر جديد؟ لن يعمل السر القديم بعد الآن.')) e.preventDefault();
          }}
        >
          <input type="hidden" name="childId" value={childId} />
          <button
            type="submit"
            disabled={resetting}
            className="rounded-lg border border-raed-green/30 px-3 py-1.5 text-sm font-semibold hover:bg-raed-sand/50 disabled:opacity-50"
          >
            {resetting ? 'لحظة…' : 'إعادة تعيين سر الطفل'}
          </button>
        </form>
      ) : null}

      {credentials ? (
        <div
          role="status"
          className="space-y-1 rounded-xl border border-raed-orange/40 bg-white p-4 text-sm"
        >
          <p className="font-bold">بيانات دخول {childName}: احفظها الآن</p>
          <p>
            اسم الدخول:{' '}
            <span className="font-bold tabular-nums" dir="ltr">
              {credentials.username}
            </span>
          </p>
          <p>
            السر:{' '}
            <span className="font-bold tabular-nums" dir="ltr">
              {credentials.password}
            </span>
          </p>
          <p className="text-raed-green/70">
            لن تظهر هذه البيانات مرة أخرى. الطفل يدخل من صفحة تسجيل الدخول باسم الدخول والسر.
          </p>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

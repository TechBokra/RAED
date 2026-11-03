'use client';

import { useActionState, useState } from 'react';

import { CredentialsBox } from '@/components/admin/CredentialsBox';
import { compactInputClass } from '@/components/ui/styles';
import type { AdminPayload, FormAction } from '@/lib/result';

type Props = {
  action: FormAction<AdminPayload>;
  adminRoles: Array<{ id: string; name: string }>;
  canGrantAdmin: boolean;
};

export function CreateUserForm({ action, adminRoles, canGrantAdmin }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [role, setRole] = useState('guardian');
  const error = state && !state.success ? state : null;
  const fieldError = (n: string) => (error?.field === n ? error.error : null);

  return (
    <form action={formAction} className="max-w-xl space-y-4" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="fullName" className="mb-1 block text-xs font-semibold">
            الاسم الكامل
          </label>
          <input id="fullName" name="fullName" required className={compactInputClass} />
          {fieldError('fullName') ? (
            <p className="mt-1 text-xs text-red-600">{fieldError('fullName')}</p>
          ) : null}
        </div>
        <div>
          <label htmlFor="email" className="mb-1 block text-xs font-semibold">
            البريد الإلكتروني
          </label>
          <input
            id="email"
            name="email"
            type="email"
            dir="ltr"
            required
            className={`${compactInputClass} text-start`}
          />
          {fieldError('email') ? (
            <p className="mt-1 text-xs text-red-600">{fieldError('email')}</p>
          ) : null}
        </div>
        <div>
          <label htmlFor="phone" className="mb-1 block text-xs font-semibold">
            رقم واتساب (اختياري)
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            dir="ltr"
            placeholder="01012345678"
            className={`${compactInputClass} text-start`}
          />
          {fieldError('phone') ? (
            <p className="mt-1 text-xs text-red-600">{fieldError('phone')}</p>
          ) : null}
        </div>
        <div>
          <label htmlFor="role" className="mb-1 block text-xs font-semibold">
            الدور
          </label>
          <select
            id="role"
            name="role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className={compactInputClass}
          >
            <option value="guardian">ولي أمر</option>
            <option value="instructor">مدرب</option>
            {canGrantAdmin ? (
              <option value="general_supervisor">مشرف (إدارة بصلاحيات محددة)</option>
            ) : null}
            {canGrantAdmin ? <option value="super_admin">مدير عام (كل الصلاحيات)</option> : null}
          </select>
        </div>
        {role === 'general_supervisor' ? (
          <div>
            <label htmlFor="adminRoleId" className="mb-1 block text-xs font-semibold">
              الدور الإداري (الصلاحيات)
            </label>
            <select
              id="adminRoleId"
              name="adminRoleId"
              defaultValue=""
              required
              className={compactInputClass}
            >
              <option value="" disabled>
                اختر
              </option>
              {adminRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            {adminRoles.length === 0 ? (
              <p className="mt-1 text-xs text-raed-green/70">
                لا أدوار إدارية بعد. أنشئ دورًا من صفحة «الأدوار الإدارية».
              </p>
            ) : null}
            {fieldError('adminRoleId') ? (
              <p className="mt-1 text-xs text-red-600">{fieldError('adminRoleId')}</p>
            ) : null}
          </div>
        ) : null}
      </div>
      <p className="text-xs text-raed-green/70">
        يُنشأ الحساب مؤكَّدًا بسر مؤقت يظهر لك هنا مرة واحدة، ومعه زر لإرساله عبر واتساب. الطالب
        (الطفل) يُنشأ من صفحة «الطلاب».
      </p>
      {error && !error.field ? (
        <p role="alert" className="text-sm text-red-600">
          {error.error}
        </p>
      ) : null}
      {state && state.success ? (
        <>
          <p role="status" className="text-sm text-raed-green-muted">
            {state.data.message}
          </p>
          {state.data.credentials ? <CredentialsBox credentials={state.data.credentials} /> : null}
        </>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-raed-green px-4 py-2 text-sm font-semibold text-white hover:bg-raed-green-light disabled:opacity-50"
      >
        {pending ? 'لحظة…' : 'إنشاء الحساب'}
      </button>
    </form>
  );
}

'use client';

import { useActionState } from 'react';
import type { AdminActionState } from '@/actions/admin-curriculum';
import { ADMIN_PERMISSIONS } from '@/lib/auth/roles';
import { PERMISSION_LABELS } from '@/lib/admin/user-schemas';

type Props = {
  action: (prev: AdminActionState, formData: FormData) => Promise<AdminActionState>;
  initial?: { id: string; name: string; permissions: string[] };
};

export function AdminRoleForm({ action, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const error = state && !state.success ? state : null;
  const prefix = initial ? `role-${initial.id}` : 'role-new';

  return (
    <form action={formAction} className="space-y-3" noValidate>
      {initial ? <input type="hidden" name="roleId" value={initial.id} /> : null}
      <div>
        <label htmlFor={`${prefix}-name`} className="mb-1 block text-xs font-semibold">
          اسم الدور
        </label>
        <input
          id={`${prefix}-name`}
          name="name"
          defaultValue={initial?.name ?? ''}
          required
          className="w-full max-w-xs rounded-lg border border-raed-green/20 bg-white px-3 py-2 text-sm"
        />
      </div>
      <fieldset className="grid gap-1.5 sm:grid-cols-2">
        <legend className="mb-1 text-xs font-semibold">الصلاحيات</legend>
        {ADMIN_PERMISSIONS.map((p) => (
          <label key={p} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="permissions"
              value={p}
              defaultChecked={initial?.permissions.includes(p)}
            />
            {PERMISSION_LABELS[p]}
          </label>
        ))}
      </fieldset>
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error.error}
        </p>
      ) : null}
      {state && state.success ? (
        <p role="status" className="text-sm text-raed-green-muted">
          {state.data.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-raed-green px-4 py-2 text-sm font-semibold text-white hover:bg-raed-green-light disabled:opacity-50"
      >
        {pending ? 'لحظة…' : initial ? 'حفظ التعديل' : 'إنشاء الدور'}
      </button>
    </form>
  );
}

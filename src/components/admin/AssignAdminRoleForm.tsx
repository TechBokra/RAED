'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { compactInputClass, smallPrimaryButton } from '@/components/ui/styles';
import type { AdminPayload, FormAction } from '@/lib/result';

type Props = {
  action: FormAction<AdminPayload>;
  userId: string;
  currentRoleId: string | null;
  roles: Array<{ id: string; name: string }>;
};

/** تعيين الدور الإداري (مجموعة الصلاحيات) لمشرف قائم. «بلا دور» = بلا أي صلاحية. المدير العام فقط. */
export function AssignAdminRoleForm({ action, userId, currentRoleId, roles }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const selectId = `admin-role-${userId}`;

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="userId" value={userId} />
      <div className="min-w-40">
        <label htmlFor={selectId} className="mb-1 block text-xs font-semibold">
          الدور الإداري
        </label>
        <select
          id={selectId}
          name="adminRoleId"
          defaultValue={currentRoleId ?? ''}
          className={compactInputClass}
        >
          <option value="">بلا دور (بلا صلاحيات)</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" disabled={pending} className={smallPrimaryButton}>
        {pending ? 'لحظة…' : 'حفظ'}
      </button>
      <InlineMessage state={state} />
    </form>
  );
}

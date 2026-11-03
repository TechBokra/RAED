import type { Metadata } from 'next';

import { saveAdminRoleAction } from '@/actions/admin-users';
import { AdminRoleForm } from '@/components/admin/AdminRoleForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getAdminRoles } from '@/data/admin-users';
import { isSuperAdminUser, requirePermission } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'الأدوار الإدارية | إدارة رائد' };

export default async function RolesPage() {
  await requirePermission('canManageUsers');
  const [roles, superAdmin] = await Promise.all([getAdminRoles(), isSuperAdminUser()]);

  if (!roles) {
    return <LoadError what="الأدوار" />;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">الأدوار الإدارية</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          دور إداري = مجموعة صلاحيات تُعطى للمشرف. المدير العام يملك كل الصلاحيات دائمًا. مثال:
          «مشرف محتوى» بصلاحية إدارة المحتوى فقط، و«محاسب» بصلاحية تأكيد الدفع فقط.
        </p>
        {!superAdmin ? (
          <p role="status" className="mt-2 rounded-xl bg-raed-orange-light px-4 py-3 text-sm">
            عرض فقط: المدير العام وحده ينشئ الأدوار ويعدّلها.
          </p>
        ) : null}
      </div>

      {superAdmin ? (
        <section className="space-y-3 rounded-2xl border border-raed-green/10 bg-white p-5">
          <h2 className="font-bold">دور جديد</h2>
          <AdminRoleForm action={saveAdminRoleAction} />
        </section>
      ) : null}

      {roles.length === 0 ? (
        <EmptyState>لا أدوار بعد.</EmptyState>
      ) : (
        <ul className="space-y-4">
          {roles.map((r) => (
            <li
              key={r.id}
              className="space-y-3 rounded-2xl border border-raed-green/10 bg-white p-5"
            >
              <h2 className="font-bold">{r.name}</h2>
              {superAdmin ? (
                <AdminRoleForm action={saveAdminRoleAction} initial={r} />
              ) : (
                <p className="text-sm text-raed-green/70">{r.permissions.length} صلاحية</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

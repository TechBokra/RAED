import type { Metadata } from 'next';

import {
  assignAdminRoleAction,
  createUserAction,
  resetUserPasswordAction,
  setUserSuspendedAction,
} from '@/actions/admin-users';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { AssignAdminRoleForm } from '@/components/admin/AssignAdminRoleForm';
import { CreateUserForm } from '@/components/admin/CreateUserForm';
import { LoadError } from '@/components/ui/PageStates';
import { getAdminUsers } from '@/data/admin-users';
import { isSuperAdminUser, requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import { ROLE_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'المستخدمون | إدارة رائد' };

export default async function UsersPage() {
  const me = await requirePermission('canManageUsers');
  const [data, superAdmin] = await Promise.all([getAdminUsers(), isSuperAdminUser()]);

  if (!data) {
    return <LoadError what="المستخدمين" />;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">المستخدمون</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          أنشئ حسابات أولياء الأمور والمدربين والمشرفين والمديرين، وأوقف الحسابات، وولّد سرًّا
          جديدًا لمن نسي. الأطفال (الطلاب) من صفحة «الطلاب».
        </p>
        {!data.emailsAvailable ? (
          <p role="status" className="mt-2 rounded-xl bg-raed-orange-light px-4 py-3 text-sm">
            مفتاح الخادم غير مضبوط: لن تظهر البريدات، ولن تعمل إضافة الحسابات وإعادة السر. أضف مفتاح
            الخادم (service role) في إعدادات Vercel.
          </p>
        ) : null}
      </div>

      <section className="space-y-3 rounded-2xl border border-raed-green/10 bg-white p-5">
        <h2 className="font-bold">إضافة مستخدم</h2>
        <CreateUserForm
          action={createUserAction}
          adminRoles={data.adminRoles}
          canGrantAdmin={superAdmin}
        />
      </section>

      <div className="overflow-x-auto rounded-2xl border border-raed-green/10 bg-white">
        <table className="w-full min-w-[40rem] text-start text-sm">
          <thead className="border-b border-raed-green/10 bg-raed-sand/40">
            <tr>
              <th className="px-4 py-3 text-start font-bold">الاسم</th>
              <th className="px-4 py-3 text-start font-bold">الدخول</th>
              <th className="px-4 py-3 text-start font-bold">الدور</th>
              <th className="px-4 py-3 text-start font-bold">التسجيل</th>
              <th className="px-4 py-3 text-start font-bold">الحالة</th>
              <th className="px-4 py-3 text-start font-bold">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {data.users.map((u) => (
              <tr key={u.id} className="border-b border-raed-green/5 align-top last:border-0">
                <td className="px-4 py-3 font-semibold">{u.fullName}</td>
                <td className="px-4 py-3" dir="ltr">
                  {u.email ?? '—'}
                </td>
                <td className="px-4 py-3">
                  {ROLE_LABELS[u.role]}
                  {u.adminRoleName ? ` · ${u.adminRoleName}` : ''}
                </td>
                <td className="px-4 py-3">{formatCairoDateTime(u.createdAt)}</td>
                <td className="px-4 py-3">{u.suspended ? 'موقوف' : 'نشط'}</td>
                <td className="space-y-2 px-4 py-3">
                  {u.id !== me.id ? (
                    <AdminActionForm
                      action={setUserSuspendedAction}
                      hidden={{ userId: u.id, suspend: u.suspended ? 'false' : 'true' }}
                      label={u.suspended ? 'تفعيل' : 'إيقاف'}
                      tone="neutral"
                      confirmMessage={
                        u.suspended ? 'تفعيل الحساب؟' : 'إيقاف الحساب؟ لن يستطيع الدخول.'
                      }
                    />
                  ) : (
                    <span className="text-xs text-raed-green/60">حسابك</span>
                  )}
                  {superAdmin && u.role === 'general_supervisor' ? (
                    <AssignAdminRoleForm
                      action={assignAdminRoleAction}
                      userId={u.id}
                      currentRoleId={u.adminRoleId}
                      roles={data.adminRoles}
                    />
                  ) : null}
                  {data.emailsAvailable ? (
                    <AdminActionForm
                      action={resetUserPasswordAction}
                      hidden={{ userId: u.id }}
                      label="سر جديد"
                      tone="neutral"
                      confirmMessage="إنشاء سر جديد؟ لن يعمل السر الحالي بعد الآن."
                    />
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

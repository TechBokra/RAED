import type { Metadata } from 'next';
import { getAdminUsers } from '@/data/admin-users';
import { requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import { ROLE_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'المستخدمون | إدارة رائد' };

export default async function UsersPage() {
  await requirePermission('canManageUsers');
  const users = await getAdminUsers();

  if (!users) {
    return (
      <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
        تعذّر تحميل المستخدمين الآن. حدّث الصفحة بعد قليل.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">المستخدمون</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          عرض فقط حاليًا. ترقية الأدوار الإدارية تتم الآن بأمر من فريق التقنية، وتُسجَّل في سجل
          القرارات.
        </p>
      </div>
      {users.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-6 text-center text-raed-green/70">
          لا مستخدمين بعد.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-raed-green/10 bg-white">
          <table className="w-full text-start text-sm">
            <thead className="border-b border-raed-green/10 bg-raed-sand/40">
              <tr>
                <th className="px-4 py-3 text-start font-bold">الاسم</th>
                <th className="px-4 py-3 text-start font-bold">الدور</th>
                <th className="px-4 py-3 text-start font-bold">تاريخ التسجيل</th>
                <th className="px-4 py-3 text-start font-bold">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-raed-green/5 last:border-0">
                  <td className="px-4 py-3 font-semibold">{u.fullName}</td>
                  <td className="px-4 py-3">{ROLE_LABELS[u.role]}</td>
                  <td className="px-4 py-3">{formatCairoDateTime(u.createdAt)}</td>
                  <td className="px-4 py-3">{u.suspended ? 'موقوف' : 'نشط'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

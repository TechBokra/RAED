import type { Metadata } from 'next';
import {
  createChildForGuardianAction,
  createStudentAccountForChildAction,
} from '@/actions/admin-users';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { CreateChildAdminForm } from '@/components/admin/CreateChildAdminForm';
import { getAdminChildren } from '@/data/admin-users';
import { ageBandFor, ageBandLabel } from '@/lib/age';
import { cairoToday } from '@/lib/cairo-time';
import { requirePermission } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'الطلاب | إدارة رائد' };

export default async function StudentsPage() {
  await requirePermission('canManageUsers');
  const data = await getAdminChildren();

  if (!data) {
    return (
      <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
        تعذّر تحميل الطلاب الآن. حدّث الصفحة بعد قليل.
      </p>
    );
  }
  const today = cairoToday();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">الطلاب</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          الطالب هو ملف الطفل التابع لولي أمر. أضف طفلًا لولي أمر قائم، ثم أنشئ له حساب دخول (اسم
          دخول وسر يظهران مرة واحدة).
        </p>
      </div>

      <section className="space-y-3 rounded-2xl border border-raed-green/10 bg-white p-5">
        <h2 className="font-bold">إضافة طفل لولي أمر</h2>
        <CreateChildAdminForm action={createChildForGuardianAction} guardians={data.guardians} />
      </section>

      {data.children.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-6 text-center text-raed-green/70">
          لا أطفال بعد.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-raed-green/10 bg-white">
          <table className="w-full text-start text-sm">
            <thead className="border-b border-raed-green/10 bg-raed-sand/40">
              <tr>
                <th className="px-4 py-3 text-start font-bold">الطفل</th>
                <th className="px-4 py-3 text-start font-bold">الفئة العمرية</th>
                <th className="px-4 py-3 text-start font-bold">ولي الأمر</th>
                <th className="px-4 py-3 text-start font-bold">حساب الدخول</th>
              </tr>
            </thead>
            <tbody>
              {data.children.map((c) => (
                <tr key={c.id} className="border-b border-raed-green/5 align-top last:border-0">
                  <td className="px-4 py-3 font-semibold">{c.fullName}</td>
                  <td className="px-4 py-3">{ageBandLabel(ageBandFor(c.birthDate, today))}</td>
                  <td className="px-4 py-3">{c.guardianName}</td>
                  <td className="px-4 py-3">
                    {c.hasAccount ? (
                      'لديه حساب'
                    ) : (
                      <AdminActionForm
                        action={createStudentAccountForChildAction}
                        hidden={{ childId: c.id }}
                        label="إنشاء حساب دخول"
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

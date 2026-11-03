import type { Metadata } from 'next';
import Link from 'next/link';
import { setSessionStatusAction } from '@/actions/admin-curriculum';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { getCurriculumOverview } from '@/data/admin-curriculum';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { DOMAIN_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'المنهج | إدارة رائد' };

export default async function CurriculumPage() {
  await requirePermission('canManageContent');
  const [data, canWrite] = await Promise.all([
    getCurriculumOverview(),
    hasPermission('canManageContent'),
  ]);

  if (!data) {
    return (
      <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
        تعذّر تحميل المنهج الآن. حدّث الصفحة بعد قليل.
      </p>
    );
  }

  const approved = data.sessions.filter((s) => s.status === 'approved').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">المنهج</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {data.programName} · <span className="tabular-nums">{approved}</span> من{' '}
          <span className="tabular-nums">{data.sessions.length}</span> جلسة معتمدة
        </p>
        <p className="mt-2 text-sm text-raed-green/70">
          الاعتماد قرار المراجعة العلمية: افتح الجلسة، اقرأها كاملة، ثم اعتمدها. لن تُفعَّل خطة قبل
          اعتماد جلساتها.
        </p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-raed-green/10 bg-white">
        <table className="w-full text-start text-sm">
          <thead className="border-b border-raed-green/10 bg-raed-sand/40">
            <tr>
              <th className="px-4 py-3 text-start font-bold">#</th>
              <th className="px-4 py-3 text-start font-bold">الجلسة</th>
              <th className="px-4 py-3 text-start font-bold">المجال</th>
              <th className="px-4 py-3 text-start font-bold">الحالة</th>
              <th className="px-4 py-3 text-start font-bold">إجراء</th>
            </tr>
          </thead>
          <tbody>
            {data.sessions.map((s) => (
              <tr key={s.id} className="border-b border-raed-green/5 last:border-0">
                <td className="px-4 py-3 tabular-nums">{s.position}</td>
                <td className="px-4 py-3">
                  <Link
                    href={`/admin/curriculum/${s.id}`}
                    className="font-semibold hover:underline"
                  >
                    {s.title}
                  </Link>
                </td>
                <td className="px-4 py-3">{DOMAIN_LABELS[s.domain] ?? s.domain}</td>
                <td className="px-4 py-3">{s.status === 'approved' ? 'معتمدة' : 'مسودة'}</td>
                <td className="px-4 py-3">
                  {canWrite ? (
                    s.status === 'draft' ? (
                      <AdminActionForm
                        action={setSessionStatusAction}
                        hidden={{ sessionId: s.id, status: 'approved' }}
                        label="اعتماد"
                        confirmMessage={`اعتماد الجلسة ${s.position}: «${s.title}»؟ تأكد أنك راجعتها.`}
                      />
                    ) : (
                      <AdminActionForm
                        action={setSessionStatusAction}
                        hidden={{ sessionId: s.id, status: 'draft' }}
                        label="إرجاع لمسودة"
                        tone="neutral"
                        confirmMessage={`إرجاع الجلسة ${s.position} إلى مسودة؟`}
                      />
                    )
                  ) : (
                    <span className="text-xs text-raed-green/60">للعرض فقط</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';

import { importProgramAction } from '@/actions/admin/content';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { LoadError } from '@/components/ui/PageStates';
import { getContentReadiness, type ProgramReadiness } from '@/data/admin/content';
import { hasPermission, requirePermission } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'جاهزية المحتوى | إدارة رائد' };

function Meter({ label, value, total }: { label: string; value: number; total: number }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span>{label}</span>
        <span className="tabular-nums font-semibold">
          {value} من {total}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={total}
        className="mt-1 h-2 overflow-hidden rounded-full bg-raed-sand"
      >
        <div className="h-full rounded-full bg-raed-green" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** ما الخطوة التالية لهذا البرنامج؟ جملة واحدة صادقة بحسب حالته. */
function nextStep(p: ProgramReadiness): string {
  if (!p.exists) return 'لم يُحمَّل بعد: اضغط «استيراد المنهج» ليدخل مسودات.';
  if (p.sessions < p.bundleSessions)
    return `ينقصه ${p.bundleSessions - p.sessions} جلسة من الحزمة: اضغط «استيراد المنهج» لإكمالها.`;
  if (p.sessionsApproved < p.sessions)
    return 'المنهج محمّل. الخطوة: مراجعة الجلسات واعتمادها ثم تفعيل الخطط.';
  if (p.plansActive === 0) return 'الجلسات معتمدة. الخطوة: تفعيل الخطط من صفحة الخطط والأسعار.';
  return 'جاهز للاشتراك.';
}

export default async function ContentReadinessPage() {
  await requirePermission('canManageContent');
  const [programs, canWrite] = await Promise.all([
    getContentReadiness(),
    hasPermission('canManageContent'),
  ]);
  if (!programs) return <LoadError what="جاهزية المحتوى" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">جاهزية المحتوى</h1>
        <p className="mt-2 text-sm text-raed-green/70">
          كل المنهج جاهز برمجيًا. أنت تقرر ما يبدأ وما يتأجل: لا يظهر للأسر إلا ما تعتمده وتفعّل
          خطته. الاستيراد يضيف الناقص فقط كمسودات ولا يغيّر ما اعتمدته.
        </p>
      </div>

      <p className="rounded-2xl border border-raed-green/10 bg-white p-4 text-sm">
        المحتوى كبير؟ أضفه وعدّله بالجملة بملف Excel من{' '}
        <Link
          href="/admin/content-import"
          className="font-semibold text-raed-orange-deep hover:underline"
        >
          التغذية بالملفات
        </Link>
        : قوالب جاهزة لكل نوع، ومعاينة بعدد التعديلات قبل التطبيق.
      </p>

      <ul className="grid gap-4 lg:grid-cols-2">
        {programs.map((p) => (
          <li
            key={p.slug}
            className="space-y-4 rounded-2xl border border-raed-green/10 bg-white p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{p.name}</h2>
                <p className="mt-1 text-xs text-raed-green/70">
                  {p.isActive ? 'مفعّل للأسر' : 'غير مفعّل بعد'}
                </p>
              </div>
              <Link
                href={`/admin/curriculum?program=${p.slug}`}
                className="shrink-0 text-sm font-semibold hover:underline"
              >
                فتح المنهج
              </Link>
            </div>

            <div className="space-y-3">
              <Meter label="الجلسات المحمّلة" value={p.sessions} total={p.bundleSessions} />
              <Meter label="الجلسات المعتمدة" value={p.sessionsApproved} total={p.bundleSessions} />
              <Meter label="التحديات المنشورة" value={p.challengesPublished} total={p.challenges} />
              <Meter label="الخطط المفعّلة" value={p.plansActive} total={p.bundlePlans} />
            </div>
            {p.challenges === 0 ? (
              <p className="text-xs text-raed-green/70">
                لا تحديات لهذا البرنامج بعد؛ الجلسات تعمل بدونها لكن التحدي اليومي لن يجد ما يعرضه.
              </p>
            ) : null}

            <p className="rounded-xl bg-raed-sand/50 p-3 text-sm">{nextStep(p)}</p>

            {canWrite && (!p.exists || p.sessions < p.bundleSessions || p.plans < p.bundlePlans) ? (
              <AdminActionForm
                action={importProgramAction}
                hidden={{ slug: p.slug }}
                label="استيراد المنهج"
                confirmMessage="سيُضاف الناقص فقط كمسودات، دون تغيير أي جلسة موجودة. متابعة؟"
              />
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';

import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getInstructorSessions, partitionSessions } from '@/data/instructor-dashboard';
import { formatCairoDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'لوحة المدرب | رائد' };

export default async function InstructorHome() {
  const sessions = await getInstructorSessions();

  if (!sessions) {
    return <LoadError what="جلساتك" />;
  }

  const { pendingReports, upcoming } = partitionSessions(sessions);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">جلساتي</h1>
        <Link
          href="/instructor/reports"
          className="rounded-xl border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
        >
          التقارير الأسبوعية
        </Link>
        <Link
          href="/instructor/path"
          className="rounded-xl border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
        >
          مسار اعتمادي
        </Link>
        <Link
          href="/instructor/profile"
          className="rounded-xl border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
        >
          ملفي العام
        </Link>
        <Link
          href="/instructor/availability"
          className="rounded-xl border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
        >
          أوقاتي المتاحة
        </Link>
        <Link
          href="/instructor/messages"
          className="rounded-xl border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
        >
          الرسائل
        </Link>
        <Link
          href="/instructor/intro"
          className="rounded-xl border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
        >
          الجلسات التعريفية
        </Link>
      </div>

      <section aria-label="تقارير مطلوبة" className="space-y-3">
        <h2 className="text-lg font-bold">تقارير مطلوبة</h2>
        {pendingReports.length === 0 ? (
          <EmptyState align="start">لا تقارير مطلوبة الآن.</EmptyState>
        ) : (
          <ul className="space-y-3">
            {pendingReports.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4"
              >
                <div>
                  <p className="font-semibold">
                    {s.childFirstName} · الجلسة <span className="tabular-nums">{s.position}</span> ·{' '}
                    {s.title}
                  </p>
                  <p className="text-sm text-raed-green/70">{formatCairoDateTime(s.scheduledAt)}</p>
                </div>
                <Link
                  href={`/instructor/sessions/${s.id}/report`}
                  className="rounded-lg bg-raed-orange px-4 py-2 text-sm font-bold text-white hover:bg-raed-orange-hover"
                >
                  اكتب التقرير
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="الجلسات القادمة" className="space-y-3">
        <h2 className="text-lg font-bold">الجلسات القادمة</h2>
        {upcoming.length === 0 ? (
          <EmptyState align="start">لا جلسات مجدولة بعد.</EmptyState>
        ) : (
          <ul className="space-y-3">
            {upcoming.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4"
              >
                <div>
                  <p className="font-semibold">
                    {s.childFirstName} · الجلسة <span className="tabular-nums">{s.position}</span> ·{' '}
                    {s.title}
                  </p>
                  <p className="text-sm text-raed-green/70">{formatCairoDateTime(s.scheduledAt)}</p>
                </div>
                <div className="flex gap-2">
                  <Link
                    href={`/session/${s.id}`}
                    className="rounded-lg bg-raed-green px-4 py-2 text-sm font-semibold text-white hover:bg-raed-green-light"
                  >
                    صفحة الجلسة
                  </Link>
                  <Link
                    href={`/instructor/sessions/${s.id}`}
                    className="rounded-lg border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
                  >
                    تغيير موعد / بلاغ
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

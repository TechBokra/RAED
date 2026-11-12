import type { Metadata } from 'next';
import Link from 'next/link';

import { TodaySessionCard } from '@/components/dashboard/instructor';
import { LinkButton } from '@/components/ui/Button';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getInstructorSessions } from '@/data/instructor-dashboard';
import { formatCairoDateTime, formatCairoWeekdayDate } from '@/lib/format';
import { planDay } from '@/lib/instructor/day';

export const metadata: Metadata = { title: 'يومي | رائد' };

const NAV = [
  { href: '/instructor/reports', label: 'التقارير الأسبوعية' },
  { href: '/instructor/path', label: 'مسار اعتمادي' },
  { href: '/instructor/profile', label: 'ملفي العام' },
  { href: '/instructor/availability', label: 'أوقاتي المتاحة' },
  { href: '/instructor/messages', label: 'الرسائل' },
  { href: '/instructor/intro', label: 'الجلسات التعريفية' },
] as const;

export default async function InstructorHome() {
  const sessions = await getInstructorSessions();

  if (!sessions) {
    return <LoadError what="جلساتك" />;
  }

  const now = new Date();
  const { pendingReports, today, later } = planDay(sessions, now);

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold">يومي</h1>
        <p className="text-sm text-raed-green/70">{formatCairoWeekdayDate(now.toISOString())}</p>
      </header>

      {pendingReports.length > 0 ? (
        <section aria-labelledby="reports-title" className="space-y-3">
          <h2 id="reports-title" className="text-lg font-bold">
            تقارير تنتظرك ({pendingReports.length.toLocaleString('ar-EG')})
          </h2>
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
                <LinkButton href={`/instructor/sessions/${s.id}/report`}>اكتب التقرير</LinkButton>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="today-title" className="space-y-3">
        <h2 id="today-title" className="text-lg font-bold">
          جلسات اليوم
        </h2>
        {today.length === 0 ? (
          <EmptyState align="start">لا جلسات متبقية اليوم.</EmptyState>
        ) : (
          <div className="space-y-4">
            {today.map((s) => (
              <TodaySessionCard
                key={s.id}
                id={s.id}
                childFirstName={s.childFirstName}
                childAge={s.childAge}
                position={s.position}
                title={s.title}
                goal={s.goal}
                activity={s.activity}
                when={formatCairoDateTime(s.scheduledAt)}
              />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="later-title" className="space-y-3">
        <h2 id="later-title" className="text-lg font-bold">
          القادمة
        </h2>
        {later.length === 0 ? (
          <EmptyState align="start">لا جلسات مجدولة بعد.</EmptyState>
        ) : (
          <ul className="space-y-3">
            {later.map((s) => (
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
                <div className="flex flex-wrap gap-2">
                  <LinkButton href={`/instructor/sessions/${s.id}`} variant="secondary">
                    تحضير / تغيير موعد
                  </LinkButton>
                  <LinkButton href={`/session/${s.id}`} variant="ink">
                    صفحة الجلسة
                  </LinkButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <nav aria-label="أقسامي" className="flex flex-wrap gap-2 border-t border-raed-green/10 pt-6">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className="inline-flex min-h-11 items-center rounded-xl border border-raed-green/30 px-4 text-sm font-semibold hover:bg-raed-sand/50"
          >
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

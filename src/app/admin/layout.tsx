import Link from 'next/link';
import type { ReactNode } from 'react';

import { signOutAction } from '@/actions/auth';
import { NotificationBell } from '@/components/NotificationBell';
import { requireRole } from '@/lib/auth/session';
import { ROLE_LABELS } from '@/lib/labels';

const NAV = [
  { href: '/admin', label: 'نظرة عامة' },
  { href: '/admin/curriculum', label: 'المنهج' },
  { href: '/admin/challenges', label: 'التحديات اليومية' },
  { href: '/admin/plans', label: 'الخطط والأسعار' },
  { href: '/admin/enrollments', label: 'الاشتراكات والدفع' },
  { href: '/admin/instructors', label: 'المدربون' },
  { href: '/admin/incidents', label: 'البلاغات' },
  { href: '/admin/session-changes', label: 'طلبات تغيير المواعيد' },
  { href: '/admin/quality', label: 'الجودة والتقييمات' },
  { href: '/admin/activity', label: 'سجل القرارات' },
  { href: '/admin/users', label: 'المستخدمون' },
  { href: '/admin/students', label: 'الطلاب' },
  { href: '/admin/roles', label: 'الأدوار الإدارية' },
  { href: '/admin/discounts', label: 'أكواد الخصم' },
  { href: '/admin/settings', label: 'الإعدادات' },
] as const;

const COMING_SOON = ['التقارير الأسبوعية', 'الاستبيان التعريفي'] as const;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const profile = await requireRole(['general_supervisor', 'super_admin']);

  return (
    <div className="min-h-screen bg-raed-cream text-raed-green">
      <header className="border-b border-raed-green/10 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/admin" className="text-xl font-bold">
            رائد · الإدارة
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <span>
              {profile.fullName} · {ROLE_LABELS[profile.role]}
            </span>
            <NotificationBell />
            <form action={signOutAction}>
              <button type="submit" className="font-semibold text-raed-orange hover:underline">
                تسجيل الخروج
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 md:grid-cols-[14rem_1fr]">
        <aside className="space-y-6 text-sm">
          <nav aria-label="أقسام الإدارة" className="flex flex-col gap-1">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-lg px-3 py-2 font-semibold hover:bg-raed-sand/60"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div>
            <p className="mb-2 px-3 text-xs font-bold text-raed-green/60">قريبًا</p>
            <ul className="space-y-1.5 px-3 text-xs text-raed-green/60">
              {COMING_SOON.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </aside>
        <main>{children}</main>
      </div>
    </div>
  );
}

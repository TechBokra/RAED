import Link from 'next/link';
import type { ReactNode } from 'react';

import { AppHeader } from '@/components/ui/AppHeader';
import { CollapsibleNav } from '@/components/ui/CollapsibleNav';
import { requireRole } from '@/lib/auth/session';
import { ROLE_LABELS } from '@/lib/labels';

const NAV = [
  { href: '/admin', label: 'نظرة عامة' },
  { href: '/admin/site', label: 'إدارة الموقع' },
  { href: '/admin/images', label: 'صور الموقع' },
  { href: '/admin/ads', label: 'الإعلانات' },
  { href: '/admin/faq', label: 'الأسئلة الشائعة' },
  { href: '/admin/badges', label: 'الشارات' },
  { href: '/admin/content', label: 'جاهزية المحتوى' },
  { href: '/admin/curriculum', label: 'المنهج' },
  { href: '/admin/challenges', label: 'التحديات اليومية' },
  { href: '/admin/plans', label: 'الخطط والأسعار' },
  { href: '/admin/enrollments', label: 'الاشتراكات والدفع' },
  { href: '/admin/finance', label: 'المال والأقساط' },
  { href: '/admin/instructors', label: 'المدربون' },
  { href: '/admin/join-requests', label: 'طلبات المدربين' },
  { href: '/admin/incidents', label: 'البلاغات' },
  { href: '/admin/recordings', label: 'تسجيل الجلسات' },
  { href: '/admin/safeguarding', label: 'الحماية والخصوصية' },
  { href: '/admin/session-changes', label: 'طلبات تغيير المواعيد' },
  { href: '/admin/quality', label: 'الجودة والتقييمات' },
  { href: '/admin/measurement', label: 'القياس' },
  { href: '/admin/activity', label: 'سجل القرارات' },
  { href: '/admin/users', label: 'المستخدمون' },
  { href: '/admin/reports', label: 'التقارير الأسبوعية' },
  { href: '/admin/messages', label: 'الرسائل' },
  { href: '/admin/members', label: 'المستخدمون 15–18' },
  { href: '/admin/intake', label: 'الجلسات التعريفية' },
  { href: '/admin/offerings', label: 'الورش والاستشارات' },
  { href: '/admin/data-requests', label: 'طلبات البيانات' },
  { href: '/admin/students', label: 'الطلاب' },
  { href: '/admin/roles', label: 'الأدوار الإدارية' },
  { href: '/admin/discounts', label: 'أكواد الخصم' },
  { href: '/admin/kpis', label: 'مؤشرات الأداء' },
  { href: '/admin/data-map', label: 'خريطة البيانات' },
  { href: '/admin/settings', label: 'الإعدادات' },
] as const;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const profile = await requireRole(['general_supervisor', 'super_admin']);

  return (
    <div className="min-h-screen bg-raed-cream text-raed-green">
      <AppHeader
        brand="رائد · الإدارة"
        brandHref="/admin"
        userLabel={`${profile.fullName} · ${ROLE_LABELS[profile.role]}`}
        width="max-w-6xl"
      />
      <div className="mx-auto grid max-w-6xl gap-4 px-4 py-6 md:grid-cols-[14rem_1fr] md:gap-8 md:py-8">
        <aside className="text-sm">
          <CollapsibleNav label="أقسام الإدارة" from="md">
            <nav aria-label="أقسام الإدارة" className="flex flex-col gap-1">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-lg px-3 py-2.5 font-semibold hover:bg-raed-sand/60"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </CollapsibleNav>
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}

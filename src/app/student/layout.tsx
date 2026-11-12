import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { AppHeader } from '@/components/ui/AppHeader';
import { DashboardNav } from '@/components/ui/DashboardNav';
import { getOwnChildId } from '@/data/child-progress';
import { getFeatureFlags } from '@/data/feature-flags';
import { hasSeparateGuardian } from '@/data/purchase-requests';
import { requireRole } from '@/lib/auth/session';
import { studentNavItems } from '@/lib/dashboard-nav';

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const profile = await requireRole(['student', 'member']);
  // «المستخدم» الذي لم يُربط بولي أمر بعد لا لوحة له: يذهب لصفحة الكود.
  if (profile.role === 'member' && !(await getOwnChildId())) redirect('/member');

  const flags = await getFeatureFlags();
  const items = studentNavItems({
    coachMessagesOpen: flags['messages.coach'],
    canRequest: flags['requests.student_open'] && (await hasSeparateGuardian(profile.id)),
  });

  return (
    <div className="min-h-screen bg-raed-cream text-raed-green">
      <AppHeader brand="رائد" signOutLabel="خروج" width="max-w-3xl" />
      <DashboardNav label="أقسام الطالب" root="/student" items={items} width="max-w-3xl" />
      <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
    </div>
  );
}

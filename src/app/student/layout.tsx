import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { AppHeader } from '@/components/ui/AppHeader';
import { getOwnChildId } from '@/data/child-progress';
import { requireRole } from '@/lib/auth/session';

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const profile = await requireRole(['student', 'member']);
  // «المستخدم» الذي لم يُربط بولي أمر بعد لا لوحة له: يذهب لصفحة الكود.
  if (profile.role === 'member' && !(await getOwnChildId())) redirect('/member');

  return (
    <div className="min-h-screen bg-raed-cream text-raed-green">
      <AppHeader brand="رائد" signOutLabel="خروج" width="max-w-3xl" />
      <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
    </div>
  );
}

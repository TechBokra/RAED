import type { ReactNode } from 'react';

import { AppHeader } from '@/components/ui/AppHeader';
import { requireRole } from '@/lib/auth/session';

export default async function StudentLayout({ children }: { children: ReactNode }) {
  await requireRole(['student']);

  return (
    <div className="min-h-screen bg-raed-cream text-raed-green">
      <AppHeader brand="رائد" signOutLabel="خروج" width="max-w-3xl" />
      <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
    </div>
  );
}

import type { ReactNode } from 'react';

import { signOutAction } from '@/actions/auth';
import { NotificationBell } from '@/components/NotificationBell';
import { requireRole } from '@/lib/auth/session';

export default async function StudentLayout({ children }: { children: ReactNode }) {
  await requireRole(['student']);

  return (
    <div className="min-h-screen bg-raed-cream text-raed-green">
      <header className="border-b border-raed-green/10 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <span className="text-xl font-bold">رائد</span>
          <div className="flex items-center gap-4 text-sm">
            <NotificationBell />
            <form action={signOutAction}>
              <button
                type="submit"
                className="text-sm font-semibold text-raed-orange hover:underline"
              >
                خروج
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
    </div>
  );
}

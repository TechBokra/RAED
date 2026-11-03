import Link from 'next/link';
import type { ReactNode } from 'react';

import { signOutAction } from '@/actions/auth';
import { NotificationBell } from '@/components/NotificationBell';
import { requireRole } from '@/lib/auth/session';

export default async function InstructorLayout({ children }: { children: ReactNode }) {
  const profile = await requireRole(['instructor']);
  return (
    <div className="min-h-screen bg-raed-cream text-raed-green">
      <header className="border-b border-raed-green/10 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <Link href="/instructor" className="text-xl font-bold">
            رائد · المدرب
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <span>{profile.fullName}</span>
            <NotificationBell />
            <form action={signOutAction}>
              <button type="submit" className="font-semibold text-raed-orange hover:underline">
                تسجيل الخروج
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">{children}</main>
    </div>
  );
}

import type { ReactNode } from 'react';

import { AppHeader } from '@/components/ui/AppHeader';
import { requireGuardianAccount } from '@/lib/auth/session';

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const profile = await requireGuardianAccount();

  return (
    <div className="min-h-screen bg-raed-cream text-raed-green">
      <AppHeader brand="رائد" brandHref="/account" userLabel={profile.fullName} width="max-w-5xl" />
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </div>
  );
}

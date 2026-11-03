import type { ReactNode } from 'react';

import { AppHeader } from '@/components/ui/AppHeader';
import { requireRole } from '@/lib/auth/session';

export default async function InstructorLayout({ children }: { children: ReactNode }) {
  const profile = await requireRole(['instructor']);
  return (
    <div className="min-h-screen bg-raed-cream text-raed-green">
      <AppHeader
        brand="رائد · المدرب"
        brandHref="/instructor"
        userLabel={profile.fullName}
        width="max-w-4xl"
      />
      <main className="mx-auto max-w-4xl px-4 py-8">{children}</main>
    </div>
  );
}

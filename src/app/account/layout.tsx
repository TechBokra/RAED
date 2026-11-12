import type { ReactNode } from 'react';

import { AppHeader } from '@/components/ui/AppHeader';
import { DashboardNav } from '@/components/ui/DashboardNav';
import { getPendingRequestsCount } from '@/data/commerce/purchase-requests';
import { getFeatureFlags } from '@/data/site/feature-flags';
import { requireGuardianAccount } from '@/lib/auth/session';
import { guardianNavItems } from '@/lib/dashboard-nav';

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const [profile, flags] = await Promise.all([requireGuardianAccount(), getFeatureFlags()]);
  const requestsOpen = flags['requests.student_open'];
  const items = guardianNavItems({
    independent: profile.role === 'member',
    messagesOpen: flags['messages.parent_trainer'],
    requestsOpen,
    pendingRequests: requestsOpen ? await getPendingRequestsCount() : 0,
  });

  return (
    <div className="min-h-screen bg-raed-cream text-raed-green">
      <AppHeader brand="رائد" brandHref="/account" userLabel={profile.fullName} width="max-w-5xl" />
      <DashboardNav label="أقسام حسابك" root="/account" items={items} width="max-w-5xl" />
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </div>
  );
}

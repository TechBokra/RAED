import type { ReactNode } from 'react';

import { AdminNav } from '@/components/admin/AdminNav';
import { AppHeader } from '@/components/ui/AppHeader';
import { CollapsibleNav } from '@/components/ui/CollapsibleNav';
import { getAdminNavContext } from '@/data/admin-nav';
import { requireRole } from '@/lib/auth/session';
import { ROLE_LABELS } from '@/lib/labels';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const profile = await requireRole(['general_supervisor', 'super_admin']);

  const { groups, badges } = await getAdminNavContext();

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
            <AdminNav groups={groups} badges={badges} />
          </CollapsibleNav>
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}

import type { Metadata } from 'next';

import { saveBadgeAction, setBadgeActiveAction } from '@/actions/admin-badges';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { BadgeForm, EMPTY_BADGE } from '@/components/admin/BadgeForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getAdminBadges } from '@/data/admin-badges';
import { getAdminSeasons } from '@/data/admin-seasons';
import { requirePermission } from '@/lib/auth/session';
import { describeBadgeRule } from '@/lib/badges/badges';

export const metadata: Metadata = { title: 'الشارات | إدارة رائد' };
export const dynamic = 'force-dynamic';

export default async function AdminBadgesPage() {
  await requirePermission('canManageContent');
  const [badges, seasons] = await Promise.all([getAdminBadges(), getAdminSeasons()]);
  if (!badges || !seasons) return <LoadError what="الشارات" />;
  const seasonNames = new Map(seasons.map((s) => [s.id, s.name]));
  const active = badges.filter((b) => b.isActive).length;

  return (
    <div className="space-y-8">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold">الشارات</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {badges.length} شارة، منها {active} مفعّلة. تُمنح الشارة تلقائيًا حين يحقق الطفل قاعدتها
          بعد إتمام تحدٍّ أو نشاط من رحلة الأسبوع. إيقاف الشارة يمنع منحها لأحد جديد ويُبقيها لمن
          نالها. تعديل القاعدة لا يسحب شارة نالها أحد، ويسري على من لم ينلها بعد.
        </p>
      </div>

      <details className={cardClass}>
        <summary className="cursor-pointer font-bold">+ شارة جديدة</summary>
        <div className="mt-4">
          <BadgeForm action={saveBadgeAction} initial={EMPTY_BADGE} seasons={seasons} />
        </div>
      </details>

      {badges.length === 0 ? (
        <EmptyState>لا شارات بعد.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {badges.map((b) => {
            const rule = (b.rule ?? {}) as {
              type?: string;
              domain?: string;
              season?: string;
              count?: number;
            };
            return (
              <li key={b.id} className={cardClass}>
                <p className="text-xs font-semibold text-raed-orange-deep">
                  {b.isActive ? 'مفعّلة' : 'موقوفة'} · نالها {b.earned} طفلًا
                </p>
                <p className="mt-1 font-bold">{b.name}</p>
                {b.description ? (
                  <p className="mt-1 text-sm text-raed-green/75">{b.description}</p>
                ) : null}
                <p className="mt-1 text-sm">القاعدة: {describeBadgeRule(b.rule, seasonNames)}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <AdminActionForm
                    action={setBadgeActiveAction}
                    hidden={{ id: b.id, active: b.isActive ? 'false' : 'true' }}
                    label={b.isActive ? 'إيقاف' : 'تفعيل'}
                    tone={b.isActive ? 'neutral' : 'primary'}
                  />
                </div>
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-semibold text-raed-orange-deep">
                    تعديل
                  </summary>
                  <div className="mt-4">
                    <BadgeForm
                      action={saveBadgeAction}
                      initial={{
                        id: b.id,
                        name: b.name,
                        description: b.description ?? '',
                        ruleType: rule.type ?? 'challenges_completed',
                        domain: rule.domain ?? '',
                        season: rule.season ?? '',
                        count: rule.count ?? 1,
                      }}
                      seasons={seasons}
                    />
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

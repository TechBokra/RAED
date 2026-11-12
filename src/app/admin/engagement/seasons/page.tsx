import type { Metadata } from 'next';
import Link from 'next/link';

import { saveSeasonAction, setSeasonActiveAction } from '@/actions/admin/engagement';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { SeasonForm } from '@/components/admin/EngagementForms';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getAdminSeasons } from '@/data/admin/seasons';
import { requirePermission } from '@/lib/auth/session';
import { cairoToday } from '@/lib/cairo-time';
import { SEASON_STATE_LABELS, seasonState } from '@/lib/engagement/seasons';

export const metadata: Metadata = { title: 'المواسم | إدارة رائد' };
export const dynamic = 'force-dynamic';

export default async function SeasonsPage() {
  await requirePermission('canManageContent');
  const seasons = await getAdminSeasons();
  if (!seasons) return <LoadError what="المواسم" />;
  const today = cairoToday();

  return (
    <div className="space-y-6">
      <div className="max-w-2xl">
        <Link href="/admin/engagement" className="text-sm font-semibold text-raed-orange-deep">
          → رحلة الأسبوع
        </Link>
        <h1 className="mt-2 text-2xl font-bold">المواسم</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          الموسم فترة تحدد تاريخيها بنفسك (رمضان، العطلة الصيفية…). خلال الموسم المفعّل تظهر رسالته
          في بطاقة رحلة الطفل. ولمنح شارة موسمية أضفها من صفحة الشارات بقاعدة «إتمام أنشطة خلال
          موسم». لا يُحذف الموسم بل يُوقَف، وتبقى الشارات التي نالها الأطفال.
        </p>
      </div>

      <details className={cardClass}>
        <summary className="cursor-pointer font-bold">+ موسم جديد</summary>
        <div className="mt-4">
          <SeasonForm action={saveSeasonAction} />
        </div>
      </details>

      {seasons.length === 0 ? (
        <EmptyState>لا مواسم بعد.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {seasons.map((s) => (
            <li key={s.id} className={cardClass}>
              <p className="text-xs font-semibold text-raed-orange-deep">
                {s.isActive
                  ? SEASON_STATE_LABELS[seasonState(s.startsOn, s.endsOn, today)]
                  : 'موقوف'}
              </p>
              <p className="mt-1 font-bold">{s.name}</p>
              <p className="mt-1 text-sm tabular-nums" dir="ltr">
                {s.startsOn} → {s.endsOn}
              </p>
              {s.message ? <p className="mt-1 text-sm text-raed-green/75">{s.message}</p> : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <AdminActionForm
                  action={setSeasonActiveAction}
                  hidden={{ id: s.id, active: s.isActive ? 'false' : 'true' }}
                  label={s.isActive ? 'إيقاف' : 'تفعيل'}
                  tone={s.isActive ? 'neutral' : 'primary'}
                />
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-semibold text-raed-orange-deep">
                  تعديل
                </summary>
                <div className="mt-4">
                  <SeasonForm
                    action={saveSeasonAction}
                    initial={{
                      id: s.id,
                      name: s.name,
                      startsOn: s.startsOn,
                      endsOn: s.endsOn,
                      message: s.message ?? '',
                    }}
                  />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

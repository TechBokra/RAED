import type { Metadata } from 'next';

import { saveSafeguardingAction, saveTeenPrivacyAction } from '@/actions/admin/safeguarding';
import { SafeguardingForm } from '@/components/admin/SafeguardingForm';
import { TeenPrivacyForm } from '@/components/admin/TeenPrivacyForm';
import { cardClass } from '@/components/ui/styles';
import { getOfficerOptions, getSafeguardingConfig } from '@/data/sessions/safeguarding';
import { getTeenPrivacyConfig } from '@/data/student/teen-privacy';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { teenNoticeForGuardian, teenNoticeForTeen } from '@/lib/privacy/teen-policy';
import { HOTLINES, REFERRAL_LEVEL_INFO, REFERRAL_LEVELS } from '@/lib/safeguarding/policy';

export const metadata: Metadata = { title: 'الحماية والخصوصية | إدارة رائد' };

export default async function SafeguardingPage() {
  await requirePermission('canManageIncidents');
  const [teen, canSettings, protocol, officers] = await Promise.all([
    getTeenPrivacyConfig(),
    hasPermission('canManageSettings'),
    getSafeguardingConfig(),
    getOfficerOptions(),
  ]);
  const officerName = officers?.find((o) => o.id === protocol?.officerId)?.name ?? null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">الحماية والخصوصية</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          ما يراه ولي الأمر عن المراهق، وبروتوكول الإحالة عند القلق على سلامة طفل.
        </p>
      </div>

      <section aria-label="سرية المراهق" className={`space-y-4 ${cardClass}`}>
        <h2 className="font-bold">سرية المراهق</h2>
        <p className="text-sm text-raed-green/80">
          يتابع ولي الأمر المراهق دائمًا (الحضور والتقارير والنقاط والتقدّم). أما إجابات المراهق في
          المجالات المختارة أدناه فلا يراها، ويرى «أُنجز» ونقاطه فقط. المدرب والإدارة يرون الإجابات.
        </p>
        {canSettings ? (
          <TeenPrivacyForm action={saveTeenPrivacyAction} value={teen} />
        ) : (
          <p className="text-sm">
            {teen.enabled ? 'مفعّلة' : 'موقوفة'} · من عمر {teen.fromAge}. (تعديلها يحتاج صلاحية
            الإعدادات.)
          </p>
        )}
        <div className="space-y-1 text-xs text-raed-green/70">
          <p>ما يقرؤه ولي الأمر: «{teenNoticeForGuardian(teen)}»</p>
          {teenNoticeForTeen(teen).hidden.map((h) => (
            <p key={h}>ما يقرؤه المراهق: «{h}»</p>
          ))}
        </div>
      </section>

      <section aria-label="بروتوكول الإحالة" className={`space-y-4 ${cardClass}`}>
        <h2 className="font-bold">بروتوكول الإحالة لمتخصص</h2>
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          هذا البروتوكول مسوّدة تشغيلية. يحتاج مراجعة متخصص نفسي أو محامٍ قبل الإطلاق.
        </p>
        <ul className="space-y-2 text-sm">
          {REFERRAL_LEVELS.map((l) => (
            <li key={l} className="rounded-xl bg-white p-3">
              <p className="font-semibold">{REFERRAL_LEVEL_INFO[l].label}</p>
              <p className="text-raed-green/80">متى: {REFERRAL_LEVEL_INFO[l].when}</p>
              <p className="text-raed-green/80">الإجراء: {REFERRAL_LEVEL_INFO[l].action}</p>
            </li>
          ))}
        </ul>
        <p className="text-sm">
          أرقام الطوارئ: {HOTLINES.map((h) => `${h.name} ${h.number} (${h.note})`).join(' · ')}
        </p>
        {protocol && officers ? (
          canSettings ? (
            <SafeguardingForm
              action={saveSafeguardingAction}
              value={protocol}
              officers={officers}
            />
          ) : (
            <p className="text-sm">
              المسؤول: {officerName ?? 'لم يُعيَّن بعد'} · الإبلاغ التلقائي في الأحمر:{' '}
              {protocol.notifyGuardianOnRed ? 'نعم' : 'لا'} · المهلة {protocol.escalationHours}{' '}
              ساعات. (تعديلها يحتاج صلاحية الإعدادات.)
            </p>
          )
        ) : (
          <p className="text-sm text-red-700">تعذّر تحميل إعداد البروتوكول. حدّث الصفحة.</p>
        )}
        {protocol && !protocol.officerId ? (
          <p className="text-sm font-semibold text-red-700">
            لم يُعيَّن مسؤول حماية الطفل بعد: عيّنه قبل الإطلاق.
          </p>
        ) : null}
      </section>
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';

import {
  addPhraseAction,
  saveEngagementConfigAction,
  savePointsRuleAction,
  setPhraseActiveAction,
} from '@/actions/admin/engagement';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import {
  EngagementConfigForm,
  PhraseForm,
  PointsRuleForm,
} from '@/components/admin/EngagementForms';
import { LaunchReadiness } from '@/components/admin/LaunchReadiness';
import { LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { countSensitivePublishedChallenges, getAdminEngagement } from '@/data/admin/engagement';
import { getFeatureFlags } from '@/data/site/feature-flags';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { levelsToText } from '@/lib/engagement/engagement';
import {
  PHRASE_BAND_LABELS,
  PHRASE_CONTEXT_LABELS,
  POINTS_RULE_LABELS,
} from '@/lib/engagement/labels';
import { buildReadiness } from '@/lib/engagement/readiness';
import { REVIEW_STATUS } from '@/lib/legal/meta';

export const metadata: Metadata = { title: 'رحلة الأسبوع | إدارة رائد' };
export const dynamic = 'force-dynamic';

export default async function AdminEngagementPage() {
  await requirePermission('canManageContent');
  const [data, flags, canSettings, sensitive] = await Promise.all([
    getAdminEngagement(),
    getFeatureFlags(),
    hasPermission('canManageSettings'),
    countSensitivePublishedChallenges(),
  ]);
  if (!data || sensitive === null) return <LoadError what="إعدادات رحلة الأسبوع" />;
  const open = flags['engagement.weekly_path'];
  const readiness = buildReadiness({
    policiesApproved: REVIEW_STATUS === 'approved',
    sensitivePublished: sensitive,
    activePhraseContexts: data.phrases.filter((p) => p.isActive).map((p) => p.context),
    requiredPhraseContexts: Object.keys(PHRASE_CONTEXT_LABELS),
  });

  return (
    <div className="space-y-8">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold">رحلة الأسبوع</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          بعد كل جلسة يرى الطفل مسارًا ثابتًا: تحديات، مهمة تطبيق، مراجعة، وتمهيد للجلسة القادمة، مع
          هدف أسبوعي وجواز أختام ومستويات. القواعد ثابتة ولا تعتمد على أداء الطفل، ولا يُستخدم ذكاء
          توليدي. الحالة الآن:{' '}
          <strong>{open ? 'مفتوحة للطلاب' : 'مغلقة (السلوك السابق: تحدٍّ يومي)'}</strong>. الفتح
          والإغلاق من «إعدادات الموقع».
        </p>
      </div>

      <LaunchReadiness readiness={readiness} open={open} />

      <section className={cardClass} aria-label="نصوص المهام والتمهيد">
        <h2 className="text-lg font-bold">نصوص المهام والتمهيد</h2>
        <p className="mt-1 text-sm text-raed-green/70">
          اكتب نصًا بديلًا بصوت الطفل لمهمة أي جلسة أو لتمهيدها (وإلا يُستعمل نص المنهج).
        </p>
        <Link
          href="/admin/engagement/texts"
          className="mt-3 inline-block text-sm font-semibold text-raed-orange-deep"
        >
          فتح محرر النصوص ←
        </Link>
      </section>

      <section className={cardClass} aria-label="المواسم">
        <h2 className="text-lg font-bold">المواسم</h2>
        <p className="mt-1 text-sm text-raed-green/70">
          حدّد فترات (رمضان، العطلة…) برسالة تظهر للطفل، ويمكن ربط شارة موسمية بها.
        </p>
        <Link
          href="/admin/engagement/seasons"
          className="mt-3 inline-block text-sm font-semibold text-raed-orange-deep"
        >
          إدارة المواسم ←
        </Link>
      </section>

      <section className={cardClass} aria-label="الإعدادات">
        <h2 className="mb-3 text-lg font-bold">الهدف الأسبوعي والمستويات واسم المرشد</h2>
        {canSettings ? (
          <EngagementConfigForm
            action={saveEngagementConfigAction}
            weeklyGoal={data.config.weeklyGoal}
            windowDays={data.config.windowDays}
            guideName={data.config.guideName}
            levelsText={levelsToText(data.config.levels)}
          />
        ) : (
          <p className="text-sm text-raed-green/70">
            الهدف {data.config.weeklyGoal} أنشطة أسبوعيًا، ومهلة الإجابة {data.config.windowDays}{' '}
            أيام. تعديلها يحتاج صلاحية إدارة الإعدادات.
          </p>
        )}
      </section>

      <section className="space-y-3" aria-label="قواعد النقاط">
        <h2 className="text-lg font-bold">قواعد النقاط</h2>
        <p className="text-sm text-raed-green/70">
          النقاط على الإتمام لا على صحة الإجابة. التغيير يسري على ما يُنجَز بعده فقط ولا يعدّل
          نقاطًا سبق منحها.
        </p>
        <ul className="space-y-3">
          {data.rules.map((r) => (
            <li key={r.key} className={cardClass}>
              {canSettings ? (
                <PointsRuleForm
                  action={savePointsRuleAction}
                  ruleKey={r.key}
                  label={POINTS_RULE_LABELS[r.key] ?? r.description ?? r.key}
                  points={r.points}
                  active={r.isActive}
                />
              ) : (
                <p>
                  {POINTS_RULE_LABELS[r.key] ?? r.key}: {r.points} نقطة
                  {r.isActive ? '' : ' (موقوفة)'}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3" aria-label="عبارات المرشد">
        <h2 className="text-lg font-bold">عبارات المرشد</h2>
        <p className="text-sm text-raed-green/70">
          عبارات ثابتة قصيرة يختار التطبيق بينها بحسب المناسبة (لا توليد ولا ذكر اسم الطفل).
        </p>
        <details className={cardClass}>
          <summary className="cursor-pointer font-bold">+ عبارة جديدة</summary>
          <div className="mt-4">
            <PhraseForm action={addPhraseAction} />
          </div>
        </details>
        <ul className="space-y-2">
          {data.phrases.map((p) => (
            <li
              key={p.id}
              className={`${cardClass} flex flex-wrap items-center justify-between gap-3`}
            >
              <div>
                <p className="text-xs font-semibold text-raed-orange-deep">
                  {PHRASE_CONTEXT_LABELS[p.context] ?? p.context} ·{' '}
                  {p.ageBand ? (PHRASE_BAND_LABELS[p.ageBand] ?? p.ageBand) : 'كل الأعمار'} ·{' '}
                  {p.isActive ? 'مفعّلة' : 'موقوفة'}
                </p>
                <p className="mt-1 text-sm">{p.body}</p>
              </div>
              <AdminActionForm
                action={setPhraseActiveAction}
                hidden={{ id: p.id, active: p.isActive ? 'false' : 'true' }}
                label={p.isActive ? 'إيقاف' : 'تفعيل'}
                tone={p.isActive ? 'neutral' : 'primary'}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

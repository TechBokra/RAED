import type { Metadata } from 'next';
import Link from 'next/link';

import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getChallengePoolHealth } from '@/data/admin-challenge-health';
import { ageBandLabel } from '@/lib/age';
import { requirePermission } from '@/lib/auth/session';
import { planCoverage } from '@/lib/challenges/pool-health';
import { DOMAIN_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'صحة مخزون التحديات | إدارة رائد' };

const LEVEL_STYLE = {
  full: 'bg-raed-green/10 text-raed-green',
  partial: 'bg-raed-orange/15 text-raed-orange-hover',
  none: 'bg-red-50 text-red-700',
} as const;
const LEVEL_LABEL = { full: 'مغطّاة', partial: 'تغطية جزئية', none: 'بلا تغطية' } as const;

export default async function ChallengeHealthPage() {
  await requirePermission('canManageContent');
  const health = await getChallengePoolHealth();
  if (!health) return <LoadError what="مؤشرات المخزون" />;

  const { matrix, plans, enrollments: en, min_per_session: min } = health;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/challenges" className="text-sm underline-offset-2 hover:underline">
          ← التحديات اليومية
        </Link>
        <h1 className="mt-2 text-2xl font-bold">صحة مخزون التحديات</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          الجلسة «مغطّاة» إذا كان لها <span className="tabular-nums">{min}</span> تحديات منشورة على
          الأقل (ثلاثة لأيام الأسبوع وواحد احتياطي). الأرقام أعداد فقط ولا تتضمن بيانات أطفال.
        </p>
      </div>

      <section aria-label="التسجيلات النشطة" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'تسجيلات نشطة', value: en.active, hint: 'يُسنَد لها تحدٍّ يوميًا' },
          {
            label: 'مخزون نفد',
            value: en.empty_pool,
            hint: 'لا تحدي صالح متبقٍّ للطفل',
            warn: en.empty_pool > 0,
          },
          {
            label: 'مخزون قليل',
            value: en.low_pool,
            hint: 'أقل من 7 تحديات متبقية',
            warn: en.low_pool > 0,
          },
          {
            label: 'بلا إسناد اليوم',
            value: en.without_today,
            hint: 'يُقرأ بعد تشغيل المهمة اليومية',
          },
        ].map((c) => (
          <div
            key={c.label}
            className={`rounded-2xl border p-4 ${
              c.warn ? 'border-raed-orange/40 bg-raed-orange/5' : 'border-raed-green/10 bg-white'
            }`}
          >
            <p className="text-xs text-raed-green/70">{c.label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{c.value}</p>
            <p className="mt-1 text-xs text-raed-green/70">{c.hint}</p>
          </div>
        ))}
      </section>

      <section
        aria-label="تغطية الباقات"
        className="overflow-x-auto rounded-2xl border border-raed-green/10 bg-white"
      >
        <table className="w-full min-w-[36rem] text-sm">
          <caption className="px-3 py-2 text-start font-bold">تغطية كل باقة بتحديات منشورة</caption>
          <thead className="bg-raed-sand/40">
            <tr>
              <th className="px-3 py-2 text-start">الفئة</th>
              <th className="px-3 py-2 text-start">الباقة</th>
              <th className="px-3 py-2 text-start">جلسات مغطّاة</th>
              <th className="px-3 py-2 text-start">تحديات منشورة</th>
              <th className="px-3 py-2 text-start">الحالة</th>
            </tr>
          </thead>
          <tbody>
            {plans.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-4">
                  <EmptyState>لا باقات بعد</EmptyState>
                </td>
              </tr>
            ) : (
              plans.map((p) => {
                const cov = planCoverage(p);
                return (
                  <tr key={p.plan_id} className="border-t border-raed-green/10">
                    <td className="px-3 py-2 font-semibold">
                      {ageBandLabel(p.age_band as Parameters<typeof ageBandLabel>[0])}
                    </td>
                    <td className="px-3 py-2">
                      {p.name}
                      {p.is_active ? '' : ' (غير مفعّلة)'}
                    </td>
                    <td className="px-3 py-2 tabular-nums">
                      {p.covered_sessions} / {p.sessions_count} ({cov.percent}%)
                    </td>
                    <td className="px-3 py-2 tabular-nums">{p.published_items}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${LEVEL_STYLE[cov.level]}`}
                      >
                        {LEVEL_LABEL[cov.level]}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>

      <section
        aria-label="التغطية بحسب الفئة والمحور"
        className="overflow-x-auto rounded-2xl border border-raed-green/10 bg-white"
      >
        <table className="w-full min-w-[36rem] text-sm">
          <caption className="px-3 py-2 text-start font-bold">
            التغطية بحسب الفئة والمحور (جلسات مغطّاة / كل الجلسات)
          </caption>
          <thead className="bg-raed-sand/40">
            <tr>
              <th className="px-3 py-2 text-start">الفئة</th>
              <th className="px-3 py-2 text-start">المحور</th>
              <th className="px-3 py-2 text-start">مغطّاة</th>
              <th className="px-3 py-2 text-start">منشور</th>
              <th className="px-3 py-2 text-start">بانتظار المراجعة</th>
            </tr>
          </thead>
          <tbody>
            {matrix.map((m) => (
              <tr key={`${m.age_band}-${m.domain}`} className="border-t border-raed-green/10">
                <td className="px-3 py-2 font-semibold">
                  {ageBandLabel(m.age_band as Parameters<typeof ageBandLabel>[0])}
                </td>
                <td className="px-3 py-2">{DOMAIN_LABELS[m.domain] ?? m.domain}</td>
                <td className="px-3 py-2 tabular-nums">
                  {m.covered_sessions} / {m.sessions}
                </td>
                <td className="px-3 py-2 tabular-nums">{m.published}</td>
                <td className="px-3 py-2 tabular-nums">{m.unpublished}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {en.lowest.length > 0 ? (
        <section
          aria-label="أقل المخزون"
          className="rounded-2xl border border-raed-green/10 bg-white p-4"
        >
          <h2 className="font-bold">التسجيلات الأقرب إلى نفاد المخزون</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {en.lowest.map((l) => (
              <li key={l.enrollment_id} className="flex justify-between gap-3">
                <span>تسجيل {l.enrollment_id.slice(0, 8)}</span>
                <span className="tabular-nums">{l.remaining} تحدٍّ متبقٍّ</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

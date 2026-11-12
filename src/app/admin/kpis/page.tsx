import type { Metadata } from 'next';

import { StatCard } from '@/components/admin/StatCard';
import { LoadError } from '@/components/ui/PageStates';
import { getAdminKpis, getSignupSources } from '@/data/admin/kpis';
import { getFeatureFlags } from '@/data/site/feature-flags';
import { requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import { formatNumber } from '@/lib/format';
import {
  adsCtr,
  attendanceRate,
  challengeEngagement,
  funnelSteps,
  wantsContinueRate,
} from '@/lib/kpis/kpis';
import { sourceLabel, trackedShare } from '@/lib/kpis/sources';

export const metadata: Metadata = { title: 'مؤشرات الأداء | إدارة رائد' };
export const dynamic = 'force-dynamic';

const num = (n: number) => formatNumber(n);
const egp = (n: number) => `${formatNumber(Math.round(n))} جنيه`;
const pct = (n: number | null) => (n === null ? '—' : `${formatNumber(n)}٪`);
const avg = (n: number | null) => (n === null ? '—' : `${formatNumber(n)} من ٥`);

export default async function KpisPage() {
  await requirePermission('canViewReports');
  const [k, sources, flags] = await Promise.all([
    getAdminKpis(),
    getSignupSources(30),
    getFeatureFlags(),
  ]);
  if (!k) return <LoadError what="مؤشرات الأداء" />;

  const steps = funnelSteps(k);
  const top = Math.max(steps[0]?.value ?? 0, 1);

  return (
    <div className="space-y-8">
      <header className="max-w-2xl space-y-1">
        <h1 className="text-2xl font-bold">مؤشرات الأداء</h1>
        <p className="text-sm text-raed-green/70">
          أرقام حية من القاعدة لحظة فتح الصفحة: أعداد ومتوسطات مجمّعة فقط، بلا أسماء ولا بيانات
          شخصية. النسب تظهر «—» حين لا توجد بيانات كافية بدل رقم مضلِّل.
        </p>
        <p className="text-xs text-raed-green/70">
          آخر قياس: {formatCairoDateTime(k.generated_at)}
        </p>
      </header>

      <section aria-label="النمو" className="space-y-3">
        <h2 className="text-lg font-bold">النمو</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard label="أولياء الأمور" value={num(k.people.guardians)} />
          <StatCard
            label="جدد آخر ٧ أيام"
            value={num(k.people.guardians_7d)}
            note={`${num(k.people.guardians_30d)} في آخر ٣٠ يومًا`}
          />
          <StatCard
            label="الأبناء المسجلون"
            value={num(k.people.children)}
            note={`${num(k.people.children_30d)} جديد في آخر ٣٠ يومًا`}
          />
        </div>
      </section>

      <section aria-label="قمع التحويل" className="space-y-3">
        <h2 className="text-lg font-bold">قمع التحويل</h2>
        <ol className="space-y-2">
          {steps.map((s) => (
            <li key={s.key} className="rounded-2xl border border-raed-green/10 bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-semibold">{s.label}</span>
                <span className="tabular-nums">
                  <strong className="text-lg">{num(s.value)}</strong>
                  {s.fromPrevious !== null ? (
                    <span className="ms-2 text-raed-green/70">
                      {pct(s.fromPrevious)} من الخطوة السابقة
                    </span>
                  ) : null}
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-raed-sand/60" aria-hidden>
                <div
                  className="h-full rounded-full bg-raed-orange"
                  style={{ width: `${Math.round((s.value / top) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="مصادر التسجيل" className="space-y-3">
        <h2 className="text-lg font-bold">من أين يأتي أولياء الأمور (آخر ٣٠ يومًا)</h2>
        {sources === null ? (
          <p role="alert" className="text-sm text-red-800">
            تعذّر تحميل مصادر التسجيل. أعد المحاولة بعد قليل.
          </p>
        ) : sources.tracked === 0 ? (
          <p className="rounded-2xl border border-raed-green/10 bg-white p-4 text-sm leading-7 text-raed-green/80">
            لا توجد مصادر محفوظة بعد.{' '}
            {flags['growth.source_tracking']
              ? 'التتبع مفتوح: يظهر المصدر لمن يسجّل عبر رابط فيه وسوم (مثل ?utm_source=facebook&utm_medium=cpc).'
              : 'التتبع مغلق؛ افتح «تسجيل قناة وصول ولي الأمر» من مفاتيح الإطلاق بعد اعتماد سياسة الخصوصية.'}
          </p>
        ) : (
          <>
            <p className="text-sm text-raed-green/80">
              عُرف مصدر {num(sources.tracked)} من {num(sources.signups)} تسجيلًا (
              {pct(trackedShare(sources))}). الباقي وصل مباشرة أو قبل تفعيل التتبع.
              {sources.referred > 0 ? ` منهم ${num(sources.referred)} بدعوة صديق.` : ''}
            </p>
            <div className="overflow-x-auto rounded-2xl border border-raed-green/10 bg-white">
              <table className="w-full min-w-[28rem] text-sm">
                <caption className="sr-only">تسجيلات أولياء الأمور حسب القناة</caption>
                <thead className="bg-raed-sand/40 text-start">
                  <tr>
                    <th scope="col" className="p-3 text-start font-semibold">
                      القناة
                    </th>
                    <th scope="col" className="p-3 text-start font-semibold">
                      تسجيلات
                    </th>
                    <th scope="col" className="p-3 text-start font-semibold">
                      دفعوا
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sources.rows.map((r) => (
                    <tr
                      key={`${r.source}|${r.medium}|${r.campaign}`}
                      className="border-t border-raed-green/10"
                    >
                      <th scope="row" className="p-3 text-start font-medium" dir="ltr">
                        {sourceLabel(r)}
                      </th>
                      <td className="p-3 tabular-nums">{num(r.signups)}</td>
                      <td className="p-3 tabular-nums">{num(r.paid)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-raed-green/70">
              «دفعوا» = أولياء أمور لهم اشتراك مؤكد الدفع الآن، مهما كان تاريخ الدفع.
            </p>
          </>
        )}
      </section>

      <section aria-label="الإيراد" className="space-y-3">
        <h2 className="text-lg font-bold">الإيراد المؤكد</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="آخر ٣٠ يومًا" value={egp(k.money.confirmed_30d)} />
          <StatCard label="الإجمالي" value={egp(k.money.confirmed_total)} />
          <StatCard
            label="بانتظار تأكيد الدفع"
            value={egp(k.money.awaiting)}
            note="لم يُحتسب في الإيراد بعد"
          />
          <StatCard
            label="أقساط متأخرة"
            value={egp(k.money.overdue)}
            note="أقساط لاحقة تجاوزت موعدها ولم تُدفع"
          />
        </div>
        <p className="text-xs text-raed-green/70">
          الإيراد = أقساط (أو دفعات كاملة) أكّدت الإدارة أو البوابة استلامها فعلًا، بتاريخ التأكيد.
        </p>
      </section>

      <section aria-label="الجلسات" className="space-y-3">
        <h2 className="text-lg font-bold">الجلسات (آخر ٣٠ يومًا)</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            label="نسبة الحضور"
            value={pct(attendanceRate(k))}
            note="المكتملة ÷ (المكتملة + الغياب)"
          />
          <StatCard label="جلسات مكتملة" value={num(k.sessions.completed_30d)} />
          <StatCard label="قادمة خلال ٧ أيام" value={num(k.sessions.upcoming_7d)} />
          <StatCard label="غياب الطالب" value={num(k.sessions.missed_student_30d)} />
          <StatCard label="غياب المدرب" value={num(k.sessions.missed_instructor_30d)} />
          <StatCard label="ملغاة" value={num(k.sessions.cancelled_30d)} />
        </div>
      </section>

      <section aria-label="التفاعل والرضا" className="space-y-3">
        <h2 className="text-lg font-bold">التفاعل والرضا</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            label="أطفال أجابوا تحديًا هذا الأسبوع"
            value={pct(challengeEngagement(k))}
            note={`${num(k.engagement.answering_7d)} من ${num(k.engagement.active_children)} طفلًا فعّالًا · ${num(k.engagement.answered_7d)} إجابة`}
          />
          <StatCard
            label="فهم الطفل للجلسة"
            value={avg(k.satisfaction.understanding)}
            note={`${num(k.satisfaction.feedback_30d)} تقييمًا في آخر ٣٠ يومًا`}
          />
          <StatCard label="راحة الطفل في الجلسة" value={avg(k.satisfaction.comfort)} />
          <StatCard label="يريدون الاستمرار" value={pct(wantsContinueRate(k))} />
        </div>
      </section>

      <section aria-label="الإعلانات" className="space-y-3">
        <h2 className="text-lg font-bold">الإعلانات (آخر ٣٠ يومًا)</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="ظهور" value={num(k.ads.impressions_30d)} />
          <StatCard label="نقرات" value={num(k.ads.clicks_30d)} />
          <StatCard
            label="نسبة النقر"
            value={adsCtr(k) === null ? '—' : `${formatNumber(adsCtr(k) ?? 0)}٪`}
          />
        </div>
      </section>
    </div>
  );
}

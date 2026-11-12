import { Award, CalendarCheck, Flame, Sparkles, Target } from 'lucide-react';

import { formatDayMonth } from '@/lib/format';
import { DOMAIN_LABELS } from '@/lib/labels';
import { type ChildProgress, percent } from '@/lib/progress/child-progress';

type Props = {
  progress: ChildProgress;
  /** child: لغة تشجيع بلا أي معنى «تقصير»؛ adult: يضيف ملخص الحضور والأهداف لولي الأمر والمدرب. */
  audience: 'child' | 'adult';
};

function Stat({
  icon,
  label,
  value,
  unit,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  unit: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-raed-green/10 bg-raed-cream/60 p-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-raed-orange/15 text-raed-orange-deep">
        {icon}
      </div>
      <div>
        <div className="text-xs font-medium text-raed-green/75">{label}</div>
        <div className="text-xl font-black tabular-nums">
          {value}
          <span className="ms-1 text-xs font-bold text-raed-orange-deep">{unit}</span>
        </div>
      </div>
    </div>
  );
}

function Bar({ value, label }: { value: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className="h-3 overflow-hidden rounded-full bg-raed-sand"
    >
      <div className="h-full rounded-full bg-raed-orange" style={{ width: `${value}%` }} />
    </div>
  );
}

/** تقدّم الطفل: مشترك بين لوحة الطفل وولي الأمر والمدرب. الأرقام من القاعدة فقط. */
export function ProgressView({ progress, audience }: Props) {
  const { enrollment, domains, challenges, badges, review } = progress;
  const planned = enrollment?.sessions_planned ?? 0;
  const completed = enrollment?.sessions_completed ?? 0;
  const sessionsPct = percent(completed, planned);
  const maxWeek = Math.max(1, ...challenges.weeks.map((w) => w.answered));

  return (
    <div className="space-y-6">
      <section aria-label="ملخص" className="grid gap-3 sm:grid-cols-2">
        <Stat
          icon={<Sparkles className="h-5 w-5" aria-hidden="true" />}
          label="إجمالي النقاط"
          value={progress.points_total}
          unit="نقطة"
        />
        <Stat
          icon={<Award className="h-5 w-5" aria-hidden="true" />}
          label="الشارات"
          value={badges.earned}
          unit={badges.available > 0 ? `من ${badges.available}` : 'شارة'}
        />
        <Stat
          icon={<Flame className="h-5 w-5" aria-hidden="true" />}
          label="أيام التحدي المتتالية"
          value={challenges.streak}
          unit="يوم"
        />
        <Stat
          icon={<Target className="h-5 w-5" aria-hidden="true" />}
          label="تحديات أُنجزت"
          value={challenges.answered}
          unit="تحدٍّ"
        />
      </section>

      <section
        aria-label="تقدّم الجلسات"
        className="rounded-2xl border border-raed-green/10 bg-white p-6"
      >
        <div className="flex items-center gap-2">
          <CalendarCheck className="h-5 w-5 text-raed-orange-deep" aria-hidden="true" />
          <h2 className="text-lg font-bold">رحلة الجلسات</h2>
        </div>
        {enrollment ? (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-raed-green/80">
              {enrollment.plan_name}: أكملت{' '}
              <span className="font-bold tabular-nums">{completed}</span> من{' '}
              <span className="font-bold tabular-nums">{planned}</span> جلسة
              {enrollment.sessions_upcoming > 0 ? (
                <>
                  ، وأمامك{' '}
                  <span className="font-bold tabular-nums">{enrollment.sessions_upcoming}</span>{' '}
                  جلسة قادمة
                </>
              ) : null}
              .
            </p>
            <Bar value={sessionsPct} label="نسبة الجلسات المكتملة" />
          </div>
        ) : (
          <p className="mt-3 text-sm text-raed-green/70">تبدأ رحلة الجلسات فور تفعيل الاشتراك.</p>
        )}

        {domains.length > 0 ? (
          <ul className="mt-6 space-y-3" aria-label="التقدّم في المحاور">
            {domains.map((d) => (
              <li key={d.domain}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-semibold">{DOMAIN_LABELS[d.domain] ?? d.domain}</span>
                  <span className="tabular-nums text-raed-green/70">
                    {d.completed} / {d.total}
                  </span>
                </div>
                <Bar
                  value={percent(d.completed, d.total)}
                  label={`تقدّم محور ${DOMAIN_LABELS[d.domain] ?? d.domain}`}
                />
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section
        aria-label="نشاط الأسابيع الأخيرة"
        className="rounded-2xl border border-raed-green/10 bg-white p-6"
      >
        <h2 className="text-lg font-bold">تحديات آخر ثمانية أسابيع</h2>
        {challenges.weeks.length === 0 ? (
          <p className="mt-3 text-sm text-raed-green/70">لا نشاط بعد.</p>
        ) : (
          <ol className="mt-4 flex items-end gap-2" style={{ height: '9rem' }}>
            {challenges.weeks.map((w) => (
              <li
                key={w.week_start}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              >
                <span className="text-xs font-bold tabular-nums">{w.answered}</span>
                <div
                  className="w-full rounded-t-md bg-raed-orange"
                  style={{ height: `${Math.max(4, percent(w.answered, maxWeek) * 0.75)}%` }}
                  role="img"
                  aria-label={`أسبوع ${formatDayMonth(w.week_start)}: ${w.answered} تحدٍّ و${w.points} نقطة`}
                />
                <span className="text-[10px] text-raed-green/70">
                  {formatDayMonth(w.week_start)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {audience === 'adult' && review ? (
        <section
          aria-label="ملخص تقارير الجلسات"
          className="rounded-2xl border border-raed-green/10 bg-white p-6"
        >
          <h2 className="text-lg font-bold">ملخص تقارير المدرب</h2>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-raed-green/70">جلسات حضرها</dt>
              <dd className="text-xl font-black tabular-nums">{review.present}</dd>
            </div>
            <div>
              <dt className="text-raed-green/70">جلسات غاب عنها</dt>
              <dd className="text-xl font-black tabular-nums">{review.absent}</dd>
            </div>
            <div>
              <dt className="text-raed-green/70">أهداف تحققت / جزئيًا</dt>
              <dd className="text-xl font-black tabular-nums">
                {review.objectives_met} / {review.objectives_partial}
              </dd>
            </div>
            <div>
              <dt className="text-raed-green/70">متوسط المشاركة (من 5)</dt>
              <dd className="text-xl font-black tabular-nums">
                {review.participation_avg === null ? '—' : review.participation_avg}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}
    </div>
  );
}

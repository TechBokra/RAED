import { cardClass } from '@/components/ui/styles';
import type { WeeklyReportRow } from '@/data/messages/weekly-reports';
import { DOMAIN_LABELS } from '@/lib/labels';
import { weekEnd } from '@/lib/reports/weekly';

const dayFormat = new Intl.DateTimeFormat('ar-EG', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
});

const OBJECTIVE_LABELS: Record<string, string> = {
  met: 'تحقق الهدف',
  partial: 'تحقق جزئيًا',
  not_met: 'لم يتحقق',
};

function rangeLabel(weekStart: string): string {
  const end = weekEnd(weekStart);
  const s = new Date(`${weekStart}T00:00:00Z`);
  const e = end ? new Date(`${end}T00:00:00Z`) : null;
  return e ? `من ${dayFormat.format(s)} إلى ${dayFormat.format(e)}` : weekStart;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-raed-cream px-4 py-3 text-center">
      <p className="text-xl font-extrabold tabular-nums">{value}</p>
      <p className="text-xs text-raed-green/70">{label}</p>
    </div>
  );
}

/** عرض تقرير أسبوعي واحد؛ الأرقام كلها من القاعدة، والتوصية من المدرب. children = أدوات إضافية (نشر…). */
export function WeeklyReportView({
  report,
  children,
}: {
  report: WeeklyReportRow;
  children?: React.ReactNode;
}) {
  const m = report.metrics;
  const hasSessions = m.sessions_total > 0;
  const hasChallenges = m.challenges_assigned > 0;

  return (
    <article className={`${cardClass} space-y-4`} aria-label={`تقرير ${report.childName}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="text-lg font-bold">{report.childName}</h2>
        <span className="text-sm text-raed-green/70">{rangeLabel(report.weekStart)}</span>
        {report.status === 'draft' ? (
          <span className="rounded-full bg-raed-sand px-2.5 py-0.5 text-xs font-bold">مسودة</span>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="جلسات حضرها" value={`${m.sessions_present} من ${m.sessions_total}`} />
        <Stat
          label="متوسط المشاركة (من 5)"
          value={m.participation_avg === null ? '—' : String(m.participation_avg)}
        />
        <Stat
          label="تحديات أنجزها"
          value={`${m.challenges_answered} من ${m.challenges_assigned}`}
        />
        <Stat label="نقاط الأسبوع" value={String(m.points_earned)} />
      </div>

      {m.badges.length > 0 ? (
        <p className="text-sm">
          شارات نالها: <span className="font-bold">{m.badges.join('، ')}</span>
        </p>
      ) : null}

      {hasChallenges ? (
        <p className="text-sm text-raed-green/80">
          أجاب إجابة صحيحة عن {m.challenges_correct} من {m.challenges_answered} تحديًا.
        </p>
      ) : null}

      {hasSessions ? (
        <ul className="space-y-3">
          {m.sessions.map((s) => (
            <li
              key={`${s.position}-${s.at ?? ''}`}
              className="rounded-xl border border-raed-green/10 p-3 text-sm"
            >
              <p className="font-semibold">
                الجلسة {s.position}
                {s.title ? ` · ${s.title}` : ''}
                {s.domain ? ` (${DOMAIN_LABELS[s.domain] ?? s.domain})` : ''}
              </p>
              <p className="text-raed-green/70">
                {s.attendance === 'present'
                  ? `حضر · ${OBJECTIVE_LABELS[s.objectives_met ?? ''] ?? ''}`
                  : s.attendance === 'absent'
                    ? 'غاب'
                    : 'بلا تقرير جلسة'}
              </p>
              {s.summary ? <p className="mt-1">{s.summary}</p> : null}
              {s.home_recommendation ? (
                <p className="mt-1 text-raed-green/80">للبيت: {s.home_recommendation}</p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {report.coachNote ? (
        <div className="rounded-xl bg-raed-orange/10 p-4 text-sm">
          <p className="font-bold">توصية المدرب</p>
          <p className="mt-1">{report.coachNote}</p>
        </div>
      ) : null}

      {children}
    </article>
  );
}

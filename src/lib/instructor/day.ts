import { cairoToday } from '@/lib/cairo-time';

/**
 * «يومي» للمدرب: يقسّم جلساته إلى ما يلزمه الآن (تقارير)، وجلسات اليوم (بتوقيت القاهرة)، وما بعدها.
 * دالة نقية: الوقت يُمرَّر، فلا اختبار يتعلق بساعة الجهاز.
 */

export interface DaySession {
  id: string;
  scheduledAt: string;
  status: string;
  hasReport: boolean;
}

const OPEN = ['pending', 'scheduled', 'confirmed'];

export interface DayPlan<T extends DaySession> {
  /** مضى موعدها ولا تقرير لها. الأقدم أولًا. */
  pendingReports: T[];
  /** لم تمضِ بعد وتقع اليوم بتوقيت القاهرة. الأقرب أولًا. */
  today: T[];
  /** بعد اليوم. الأقرب أولًا. */
  later: T[];
}

export function planDay<T extends DaySession>(
  sessions: readonly T[],
  now: Date = new Date(),
): DayPlan<T> {
  const nowMs = now.getTime();
  const today = cairoToday(now);
  const byTime = (a: T, b: T) => a.scheduledAt.localeCompare(b.scheduledAt);

  const pendingReports = sessions
    .filter(
      (s) => OPEN.includes(s.status) && !s.hasReport && new Date(s.scheduledAt).getTime() <= nowMs,
    )
    .sort(byTime);
  const reportIds = new Set(pendingReports.map((s) => s.id));
  const future = sessions
    .filter((s) => !reportIds.has(s.id) && new Date(s.scheduledAt).getTime() > nowMs)
    .sort(byTime);

  return {
    pendingReports,
    today: future.filter((s) => cairoToday(new Date(s.scheduledAt)) === today),
    later: future.filter((s) => cairoToday(new Date(s.scheduledAt)) !== today),
  };
}

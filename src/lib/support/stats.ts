/** تلخيص خالص لتقييمات الجلسات وأرقام التشغيل (لا قاعدة بيانات هنا فنختبره مباشرة). */

export type FeedbackRow = { understanding: number; comfort: number; wantsToContinue: boolean };

export type FeedbackSummary = {
  count: number;
  avgUnderstanding: number | null;
  avgComfort: number | null;
  /** نسبة من أبدوا رغبتهم في المتابعة (0–100)، أو null عند غياب البيانات. */
  wantsContinuePct: number | null;
};

const round1 = (n: number) => Math.round(n * 10) / 10;

export function summarizeFeedback(rows: readonly FeedbackRow[]): FeedbackSummary {
  if (rows.length === 0) {
    return { count: 0, avgUnderstanding: null, avgComfort: null, wantsContinuePct: null };
  }
  const sum = (f: (r: FeedbackRow) => number) => rows.reduce((a, r) => a + f(r), 0);
  return {
    count: rows.length,
    avgUnderstanding: round1(sum((r) => r.understanding) / rows.length),
    avgComfort: round1(sum((r) => r.comfort) / rows.length),
    wantsContinuePct: Math.round(
      (rows.filter((r) => r.wantsToContinue).length / rows.length) * 100,
    ),
  };
}

/** نسبة مئوية صحيحة، أو null إن كان المقسوم عليه صفرًا (لا نعرض «0%» وكأنه قياس فعلي). */
export function percent(part: number, total: number): number | null {
  return total > 0 ? Math.round((part / total) * 100) : null;
}

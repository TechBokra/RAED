/**
 * تجميع إحصاءات الإعلانات (ظهور ونقرات) لعرضها في اللوحة. دوال صرفة بلا قاعدة ولا شاشة.
 * الصف = إعلان × يوم × خانة (يطابق جدول ad_stats_daily).
 */

export type AdStatRow = {
  adId: string;
  day: string; // YYYY-MM-DD بتوقيت القاهرة
  placement: string; // home:mid … أو other
  impressions: number;
  clicks: number;
};

export type PlacementStat = { placement: string; impressions: number; clicks: number };
export type AdTotals = {
  impressions: number;
  clicks: number;
  last7: { impressions: number; clicks: number };
  byPlacement: PlacementStat[];
};

const EMPTY: AdTotals = {
  impressions: 0,
  clicks: 0,
  last7: { impressions: 0, clicks: 0 },
  byPlacement: [],
};

/** نسبة النقر بالمئة بخانة عشرية واحدة؛ بلا ظهور → null (لا نقسم على صفر ولا نختلق نسبة). */
export function clickRate(impressions: number, clicks: number): number | null {
  if (impressions <= 0) return null;
  return Math.round((clicks / impressions) * 1000) / 10;
}

/** يجمّع الصفوف لكل إعلان، ويُرجع أيضًا إجماليًا لكل الإعلانات تحت المفتاح '*'. `today` بصيغة YYYY-MM-DD. */
export function summarizeAdStats(rows: readonly AdStatRow[], today: string): Map<string, AdTotals> {
  const out = new Map<string, AdTotals>();
  const week = new Date(`${today}T00:00:00Z`);
  week.setUTCDate(week.getUTCDate() - 6);
  const weekStart = week.toISOString().slice(0, 10);

  const bucket = (key: string): AdTotals => {
    let t = out.get(key);
    if (!t) {
      t = { ...EMPTY, last7: { impressions: 0, clicks: 0 }, byPlacement: [] };
      out.set(key, t);
    }
    return t;
  };

  for (const row of rows) {
    for (const key of [row.adId, '*']) {
      const t = bucket(key);
      t.impressions += row.impressions;
      t.clicks += row.clicks;
      if (row.day >= weekStart) {
        t.last7.impressions += row.impressions;
        t.last7.clicks += row.clicks;
      }
      let p = t.byPlacement.find((x) => x.placement === row.placement);
      if (!p) {
        p = { placement: row.placement, impressions: 0, clicks: 0 };
        t.byPlacement.push(p);
      }
      p.impressions += row.impressions;
      p.clicks += row.clicks;
    }
  }
  for (const t of out.values()) {
    t.byPlacement.sort((a, b) => b.impressions + b.clicks - (a.impressions + a.clicks));
  }
  return out;
}

export const NO_STATS: AdTotals = EMPTY;

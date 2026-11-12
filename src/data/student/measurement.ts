import 'server-only';

import {
  MEASUREMENT_POINTS,
  type MeasurementBand,
  type MeasurementDomain,
  type MeasurementForm,
  type MeasurementLevel,
  type MeasurementPoint,
  type MeasurementSource,
  SOURCES,
} from '@/lib/measurement/schemas';
import { createServerSupabase } from '@/lib/supabase/server';

const isPoint = (v: unknown): v is MeasurementPoint =>
  typeof v === 'string' && (MEASUREMENT_POINTS as readonly string[]).includes(v);
const isSource = (v: unknown): v is MeasurementSource =>
  typeof v === 'string' && (SOURCES as readonly string[]).includes(v);

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

// ── الإدارة ──────────────────────────────────────────────────

export type AdminItem = {
  id: string;
  domain: MeasurementDomain;
  ageBand: MeasurementBand;
  source: MeasurementSource;
  form: MeasurementForm;
  position: number;
  body: string;
  reverse: boolean;
  status: 'draft' | 'approved';
};

export type AdminThreshold = {
  domain: MeasurementDomain;
  ageBand: MeasurementBand;
  low: number;
  high: number;
};

export type MeasurementAdmin = {
  enabled: boolean;
  items: AdminItem[];
  thresholds: AdminThreshold[];
};

/** بنود القياس والعتبات وحالة الفتح. يقرأها من يملك صلاحية المحتوى أو الجودة (سياسة القاعدة). */
export async function getMeasurementAdmin(): Promise<MeasurementAdmin | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const [enabledRes, itemsRes, thRes] = await Promise.all([
    supabase.rpc('measurement_enabled'),
    supabase
      .from('measurement_items')
      .select('id, domain, age_band, source, form, position, body, reverse, status')
      .order('position', { ascending: true })
      .limit(4000),
    supabase.from('measurement_thresholds').select('domain, age_band, low, high'),
  ]);
  if (enabledRes.error || itemsRes.error || thRes.error) return null;
  return {
    enabled: enabledRes.data === true,
    items: itemsRes.data.map((i) => ({
      id: i.id,
      domain: i.domain,
      ageBand: i.age_band,
      source: i.source as MeasurementSource,
      form: i.form as MeasurementForm,
      position: i.position,
      body: i.body,
      reverse: i.reverse,
      status: i.status === 'approved' ? 'approved' : 'draft',
    })),
    thresholds: thRes.data.map((t) => ({
      domain: t.domain,
      ageBand: t.age_band,
      low: Number(t.low),
      high: Number(t.high),
    })),
  };
}

export type ReviewDomain = {
  domain: MeasurementDomain;
  score: number;
  sources: number;
  level: MeasurementLevel | null;
};

export type ReviewRow = {
  enrollmentId: string;
  point: MeasurementPoint;
  childFirstName: string;
  domains: ReviewDomain[];
};

const LEVELS = new Set(['starting', 'progressing', 'mastered']);

/** طابور مراجعة الجودة: نتائج بلا مراجعة، بالدرجات الكاملة (للإدارة وحدها). */
export async function getReviewQueue(): Promise<ReviewRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('admin_measurement_review_queue');
  if (error || !Array.isArray(data)) return null;
  const rows: ReviewRow[] = [];
  for (const r of data) {
    if (!isRecord(r) || typeof r.enrollmentId !== 'string' || !isPoint(r.point)) continue;
    const domains: ReviewDomain[] = [];
    for (const d of Array.isArray(r.domains) ? r.domains : []) {
      if (!isRecord(d) || typeof d.domain !== 'string' || typeof d.score !== 'number') continue;
      domains.push({
        domain: d.domain as MeasurementDomain,
        score: d.score,
        sources: typeof d.sources === 'number' ? d.sources : 0,
        level:
          typeof d.level === 'string' && LEVELS.has(d.level) ? (d.level as MeasurementLevel) : null,
      });
    }
    rows.push({
      enrollmentId: r.enrollmentId,
      point: r.point,
      childFirstName: typeof r.childFirstName === 'string' ? r.childFirstName : '',
      domains,
    });
  }
  return rows;
}

// ── المجيب (مدرب / ولي أمر / طفل) ─────────────────────────────

export type PointStatus = {
  point: MeasurementPoint;
  open: boolean;
  total: number;
  answered: number;
};

export type FormItem = {
  itemId: string;
  domain: MeasurementDomain;
  body: string;
  answer: number | null;
};

export type GuardianReportPoint = {
  point: MeasurementPoint;
  domains: { domain: MeasurementDomain; level: MeasurementLevel }[];
};

export type MeasurementView = {
  source: MeasurementSource;
  childName: string;
  points: PointStatus[];
  forms: Partial<Record<MeasurementPoint, FormItem[]>>;
  report: GuardianReportPoint[];
};

function parseStatus(raw: unknown): PointStatus[] {
  if (!Array.isArray(raw)) return [];
  const out: PointStatus[] = [];
  for (const r of raw) {
    if (!isRecord(r) || !isPoint(r.point)) continue;
    out.push({
      point: r.point,
      open: r.open === true,
      total: typeof r.total === 'number' ? r.total : 0,
      answered: typeof r.answered === 'number' ? r.answered : 0,
    });
  }
  return out;
}

/** حالة النقاط لاشتراك للمستخدم الحالي (فارغة إن كان القياس مغلقًا أو لا صلة له بالاشتراك). */
export async function getMeasurementStatus(enrollmentId: string): Promise<PointStatus[]> {
  const supabase = await createServerSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('measurement_status', { p_enrollment: enrollmentId });
  return error ? [] : parseStatus(data);
}

/** صفحة القياس لاشتراك: نماذج النقاط المفتوحة لمصدر المستخدم، وتقرير ولي الأمر بعد المراجعة. */
export async function getMeasurementView(enrollmentId: string): Promise<MeasurementView | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data: src, error } = await supabase.rpc('measurement_my_source', {
    p_enrollment: enrollmentId,
  });
  if (error || !isSource(src)) return null;
  const [points, enrRes] = await Promise.all([
    getMeasurementStatus(enrollmentId),
    supabase
      .from('enrollments')
      .select('child_profiles(full_name)')
      .eq('id', enrollmentId)
      .maybeSingle(),
  ]);
  const childName = enrRes.data?.child_profiles?.full_name?.split(' ')[0] ?? '';

  const forms: MeasurementView['forms'] = {};
  await Promise.all(
    points
      .filter((p) => p.open && p.total > 0)
      .map(async (p) => {
        const { data } = await supabase.rpc('measurement_form_items', {
          p_enrollment: enrollmentId,
          p_point: p.point,
          p_source: src,
        });
        forms[p.point] = (data ?? []).map((i) => ({
          itemId: i.item_id,
          domain: i.domain,
          body: i.body,
          answer: i.answered,
        }));
      }),
  );

  let report: GuardianReportPoint[] = [];
  if (src === 'guardian') {
    const { data } = await supabase.rpc('guardian_measurement_report', {
      p_enrollment: enrollmentId,
    });
    if (Array.isArray(data)) {
      report = data.flatMap((r): GuardianReportPoint[] => {
        if (!isRecord(r) || !isPoint(r.point) || !Array.isArray(r.domains)) return [];
        const domains = r.domains.flatMap((d) =>
          isRecord(d) &&
          typeof d.domain === 'string' &&
          typeof d.level === 'string' &&
          LEVELS.has(d.level)
            ? [{ domain: d.domain as MeasurementDomain, level: d.level as MeasurementLevel }]
            : [],
        );
        return [{ point: r.point, domains }];
      });
    }
  }
  return { source: src, childName, points, forms, report };
}

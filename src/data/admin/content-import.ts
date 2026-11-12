import 'server-only';

import type { KindSummary } from '@/data/content-import/content-import-plan';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

export type ImportListItem = {
  id: string;
  fileName: string;
  status: 'previewed' | 'applied' | 'failed';
  createdAt: string;
  appliedAt: string | null;
};

export type KindOutcome = {
  kind: string;
  added: number;
  updated: number;
  failedTotal: number;
  failed: { n: number; label: string; message: string }[];
};

export type ImportDetail = ImportListItem & {
  kinds: KindSummary[];
  ignoredSheets: string[];
  outcome: KindOutcome[] | null;
};

const STATUSES = ['previewed', 'applied', 'failed'] as const;
const asStatus = (s: string): ImportListItem['status'] => STATUSES.find((x) => x === s) ?? 'failed';

/** آخر عمليات الرفع؛ مع `kind` فقط ما يخص ذلك النوع (الدفعات الشاملة تدخل لكل نوع فيها). */
export async function getImportHistory(
  limit = 15,
  kind?: string,
): Promise<ImportListItem[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  let query = supabase
    .from('content_imports')
    .select('id, file_name, status, created_at, applied_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (kind) query = query.contains('summary', { kinds: [{ kind }] });
  const { data, error } = await query;
  if (error) {
    log.error('getImportHistory failed', { code: error.code });
    return null;
  }
  return data.map((r) => ({
    id: r.id,
    fileName: r.file_name,
    status: asStatus(r.status),
    createdAt: r.created_at,
    appliedAt: r.applied_at,
  }));
}

/** null عند الفشل؛ undefined غير مستعمل — الدفعة غير الموجودة تُرجع 'missing'. */
export async function getImportDetail(id: string): Promise<ImportDetail | 'missing' | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('content_imports')
    .select('id, file_name, status, created_at, applied_at, summary, result')
    .eq('id', id)
    .maybeSingle();
  if (error) {
    log.error('getImportDetail failed', { code: error.code });
    return null;
  }
  if (!data) return 'missing';
  const summary = (data.summary ?? {}) as { kinds?: KindSummary[]; ignoredSheets?: string[] };
  const result = Array.isArray(data.result) ? (data.result as unknown as KindOutcome[]) : null;
  return {
    id: data.id,
    fileName: data.file_name,
    status: asStatus(data.status),
    createdAt: data.created_at,
    appliedAt: data.applied_at,
    kinds: summary.kinds ?? [],
    ignoredSheets: summary.ignoredSheets ?? [],
    outcome: result,
  };
}

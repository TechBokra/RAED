import 'server-only';

import type { Cells } from '@/lib/content-import/cells';
import type { AnyKind, KindId } from '@/lib/content-import/spec';
import { createServerSupabase } from '@/lib/supabase/server';

import { loadExisting, loadIdMaps } from './content-import';

function sortKey(c: Cells): string {
  const pos = String(Number(c.position ?? c.sortOrder ?? 0)).padStart(5, '0');
  return `${c.program ?? ''}|${pos}|${c.kind ?? c.type ?? c.context ?? c.category ?? ''}|${c.prompt ?? c.body ?? c.title ?? c.name ?? c.question ?? c.code ?? ''}`;
}

/** المحتوى الحالي بنفس أعمدة القالب (للتنزيل والتعديل ثم إعادة الرفع). null عند تعذّر القراءة. */
export async function exportContent(
  kinds: readonly AnyKind[],
): Promise<Map<KindId, Cells[]> | null> {
  const db = await createServerSupabase();
  if (!db) return null;
  const ids = await loadIdMaps(db);
  if (!ids) return null;
  const out = new Map<KindId, Cells[]>();
  for (const kind of kinds) {
    const rows = await loadExisting(db, kind.id, ids);
    if (!rows) return null;
    const cells = rows.map((r) => ({ ...kind.toCells(r.value as never), status: r.status ?? '' }));
    cells.sort((a, b) => sortKey(a).localeCompare(sortKey(b), 'ar'));
    out.set(kind.id, cells);
  }
  return out;
}

import 'server-only';

import type { ItemKind } from '@/lib/engagement/engagement';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

export type EngagementTextRow = {
  sessionId: string;
  position: number;
  domain: string;
  title: string;
  /** نص المنهج المعتمد (الأصل عند غياب بديل منشور). */
  curriculumText: string | null;
  items: Partial<Record<ItemKind, { id: string; body: string; status: 'draft' | 'published' }>>;
};

export const BANDS = ['6-9', '10-12', '13-15', '16-18'] as const;
export type Band = (typeof BANDS)[number];

/** جلسات منهج فئة عمرية مع نصوص المهمة/التمهيد البديلة. null عند الفشل. */
export async function getEngagementTexts(band: Band): Promise<EngagementTextRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data: programs, error: pErr } = await supabase
    .from('programs')
    .select('id')
    .eq('age_band', band);
  if (pErr) {
    log.error('getEngagementTexts programs failed', { code: pErr.code });
    return null;
  }
  const ids = programs.map((p) => p.id);
  if (ids.length === 0) return [];

  const { data: sessions, error: sErr } = await supabase
    .from('program_sessions')
    .select('id, position, domain, title, applied_challenge')
    .in('program_id', ids)
    .order('position');
  if (sErr) {
    log.error('getEngagementTexts sessions failed', { code: sErr.code });
    return null;
  }
  const { data: items, error: iErr } = await supabase
    .from('engagement_items')
    .select('id, kind, program_session_id, body, status')
    .in(
      'program_session_id',
      sessions.map((s) => s.id),
    );
  if (iErr) {
    log.error('getEngagementTexts items failed', { code: iErr.code });
    return null;
  }

  return sessions.map((s) => {
    const row: EngagementTextRow = {
      sessionId: s.id,
      position: s.position,
      domain: s.domain,
      title: s.title,
      curriculumText: s.applied_challenge,
      items: {},
    };
    for (const it of items) {
      if (it.program_session_id !== s.id) continue;
      if (it.kind !== 'mission' && it.kind !== 'preview') continue;
      row.items[it.kind] = {
        id: it.id,
        body: it.body,
        status: it.status === 'published' ? 'published' : 'draft',
      };
    }
    return row;
  });
}

import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';
import type { Database } from '@/types/supabase';

type Band = Database['public']['Enums']['age_band'];
type Domain = Database['public']['Enums']['content_domain'];

export type ChallengeOptionView = { id: string; label: string };

export type ChallengeItemView = {
  id: string;
  type: string;
  prompt: string;
  options: ChallengeOptionView[];
  correctId: string | null;
  explanation: string | null;
  difficulty: number;
  status: 'draft' | 'reviewed' | 'published';
};

export type ChallengeSessionGroup = {
  sessionId: string;
  position: number;
  title: string;
  items: ChallengeItemView[];
};

function toOptions(raw: unknown): ChallengeOptionView[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((o) => {
    if (o && typeof o === 'object' && 'id' in o && 'label' in o) {
      const { id, label } = o as { id: unknown; label: unknown };
      if (typeof id === 'string' && typeof label === 'string') return [{ id, label }];
    }
    return [];
  });
}

export type ChallengeCell = { band: Band; domain: Domain; published: number; total: number };

const PAGE = 1000;

/** عدّادات التقدّم: منشور/كل التحديات لكل فئة × محور. تُقرأ على صفحات لأن حد الاستجابة 1000 صف. */
export async function getChallengeMatrix(): Promise<ChallengeCell[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const cells = new Map<string, ChallengeCell>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('challenge_items')
      .select('domain, age_band, status')
      .order('id')
      .range(from, from + PAGE - 1);
    if (error) return null;
    for (const r of data) {
      const k = `${r.age_band}|${r.domain}`;
      const c = cells.get(k) ?? { band: r.age_band, domain: r.domain, published: 0, total: 0 };
      c.total += 1;
      if (r.status === 'published') c.published += 1;
      cells.set(k, c);
    }
    if (data.length < PAGE) break;
  }
  return [...cells.values()];
}

/**
 * بنك التحديات لفئة عمرية (ومحور اختياريًا) مجمّعًا حسب الجلسة. التصفية في الاستعلام لتبقى النتيجة تحت حد 1000 صف.
 * مفاتيح الإجابة تُقرأ بصلاحية canManageContent (RLS) فلا تصل لغيرهم.
 */
export async function getChallengeBank(filter: {
  band: Band;
  domain?: Domain;
}): Promise<ChallengeSessionGroup[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  let query = supabase
    .from('challenge_items')
    .select(
      'id, type, prompt, options, difficulty, status, program_sessions(id, position, title), challenge_answer_keys(correct, explanation)',
    )
    .eq('age_band', filter.band);
  if (filter.domain) query = query.eq('domain', filter.domain);
  const { data, error } = await query.order('created_at', { ascending: true }).limit(PAGE);
  if (error) return null;

  const groups = new Map<string, ChallengeSessionGroup>();
  for (const row of data) {
    const s = row.program_sessions;
    if (!s) continue;
    const key = row.challenge_answer_keys;
    const correct = key?.correct as { choice?: unknown } | null | undefined;
    const group = groups.get(s.id) ?? {
      sessionId: s.id,
      position: s.position,
      title: s.title,
      items: [],
    };
    group.items.push({
      id: row.id,
      type: row.type,
      prompt: row.prompt,
      options: toOptions(row.options),
      correctId: typeof correct?.choice === 'string' ? correct.choice : null,
      explanation: key?.explanation ?? null,
      difficulty: row.difficulty,
      status: row.status,
    });
    groups.set(s.id, group);
  }
  return [...groups.values()].sort((a, b) => a.position - b.position);
}

import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';

export type ChallengeOptionView = { id: string; label: string };

export type ChallengeItemView = {
  id: string;
  type: string;
  prompt: string;
  options: ChallengeOptionView[];
  correctId: string | null;
  explanation: string | null;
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

/** بنك التحديات مجمّعًا حسب الجلسة. مفاتيح الإجابة تُقرأ بصلاحية canManageContent (RLS) فلا تصل لغيرهم. */
export async function getChallengeBank(): Promise<ChallengeSessionGroup[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('challenge_items')
    .select(
      'id, type, prompt, options, status, program_sessions(id, position, title), challenge_answer_keys(correct, explanation)',
    )
    .order('created_at', { ascending: true });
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
      status: row.status,
    });
    groups.set(s.id, group);
  }
  return [...groups.values()].sort((a, b) => a.position - b.position);
}

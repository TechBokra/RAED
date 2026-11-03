import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';

export type DiscountRow = {
  id: string;
  code: string;
  kind: 'percent' | 'fixed';
  value: number;
  maxUses: number | null;
  usesCount: number;
  validUntil: string | null;
  isActive: boolean;
  note: string | null;
  createdAt: string;
};

export async function getDiscountCodes(): Promise<DiscountRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('discount_codes')
    .select('id, code, kind, value, max_uses, uses_count, valid_until, is_active, note, created_at')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) return null;
  return data.map((d) => ({
    id: d.id,
    code: d.code,
    kind: d.kind === 'percent' ? 'percent' : 'fixed',
    value: Number(d.value),
    maxUses: d.max_uses,
    usesCount: d.uses_count,
    validUntil: d.valid_until,
    isActive: d.is_active,
    note: d.note,
    createdAt: d.created_at,
  }));
}

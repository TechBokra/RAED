import 'server-only';

import { getCurrentProfile } from '@/lib/auth/session';
import type { OfferingCardData } from '@/lib/offerings/types';
import { createServerSupabase } from '@/lib/supabase/server';

const COLUMNS =
  'id, slug, kind, title, domain, category, age_min, age_max, audience, goal, description, topics, activities, duration_note, notes, sort_order';

/** العروض المنشورة للجمهور (الورش ثم الاستشارات حسب ترتيب الكتالوج). null = تعذّر التحميل. */
export async function getPublishedOfferings(): Promise<OfferingCardData[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('offerings')
    .select(COLUMNS)
    .eq('status', 'published')
    .order('sort_order', { ascending: true });
  if (error) {
    console.error('getPublishedOfferings failed', { code: error.code });
    return null;
  }
  return data.map((o) => ({
    id: o.id,
    kind: o.kind as OfferingCardData['kind'],
    title: o.title,
    domain: o.domain,
    category: o.category,
    ageMin: o.age_min,
    ageMax: o.age_max,
    audience: o.audience,
    goal: o.goal,
    description: o.description,
    topics: o.topics,
    activities: o.activities,
    durationNote: o.duration_note,
    notes: o.notes,
  }));
}

export type OfferingViewer =
  | { kind: 'anonymous' }
  | { kind: 'other' }
  | { kind: 'guardian'; children: { id: string; fullName: string }[] };

/** من يشاهد الصفحة: زائر، أو ولي أمر (مع أبنائه ليختار منهم)، أو دور آخر. */
export async function getOfferingViewer(): Promise<OfferingViewer> {
  const profile = await getCurrentProfile();
  if (!profile) return { kind: 'anonymous' };
  if (profile.role !== 'guardian') return { kind: 'other' };
  const supabase = await createServerSupabase();
  if (!supabase) return { kind: 'guardian', children: [] };
  const { data, error } = await supabase
    .from('child_profiles')
    .select('id, full_name')
    .is('archived_at', null)
    .order('full_name');
  if (error) {
    console.error('getOfferingViewer failed', { code: error.code });
    return { kind: 'guardian', children: [] };
  }
  return { kind: 'guardian', children: data.map((c) => ({ id: c.id, fullName: c.full_name })) };
}

import 'server-only';

import { cache } from 'react';

import { homePathForRole } from '@/lib/auth/roles';
import { getCurrentProfile } from '@/lib/auth/session';
import { log } from '@/lib/log';
import type { OfferingCardData } from '@/lib/offerings/types';
import { cachedPublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { createPublicSupabase } from '@/lib/supabase/public';
import { createServerSupabase } from '@/lib/supabase/server';

const COLUMNS =
  'id, slug, kind, title, domain, category, age_min, age_max, audience, goal, description, topics, activities, duration_note, notes, sort_order';

const loadPublished = cachedPublic<OfferingCardData[] | null>(
  ['offerings-published'],
  PUBLIC_TAGS.offerings,
  async () => {
    const supabase = createPublicSupabase();
    if (!supabase) throw new Error('supabase env missing');
    const { data, error } = await supabase
      .from('offerings')
      .select(COLUMNS)
      .eq('status', 'published')
      .order('sort_order', { ascending: true });
    if (error) throw new Error(`offerings: ${error.code}`);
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
  },
  null,
);

/** العروض المنشورة للجمهور (الورش ثم الاستشارات حسب الترتيب، ومخزَّنة مؤقتًا). null = تعذّر التحميل. */
export const getPublishedOfferings = cache(loadPublished);

export type OfferingViewer =
  | { kind: 'anonymous' }
  /** إدارة أو مدرب أو مستخدم مستقل: لا شراء من الموقع، ولهم لوحتهم. */
  | { kind: 'other'; home: string }
  /** حساب ابن (طالب أو مستخدم مرتبط): يطلب من ولي أمره ولا يشتري. */
  | { kind: 'student'; home: string }
  | { kind: 'guardian'; home: string; children: { id: string; fullName: string }[] };

/** من يشاهد الصفحة: زائر، أو ولي أمر (مع أبنائه ليختار منهم)، أو طالب، أو دور آخر؛ مع وجهة لوحته. */
export async function getOfferingViewer(): Promise<OfferingViewer> {
  const profile = await getCurrentProfile();
  if (!profile) return { kind: 'anonymous' };
  const home = homePathForRole(profile.role);
  if (profile.role === 'student') return { kind: 'student', home };
  if (profile.role !== 'guardian') return { kind: 'other', home };
  const supabase = await createServerSupabase();
  if (!supabase) return { kind: 'guardian', home, children: [] };
  const { data, error } = await supabase
    .from('child_profiles')
    .select('id, full_name')
    .is('archived_at', null)
    .order('full_name');
  if (error) {
    log.error('getOfferingViewer failed', { code: error.code });
    return { kind: 'guardian', home, children: [] };
  }
  return {
    kind: 'guardian',
    home,
    children: data.map((c) => ({ id: c.id, fullName: c.full_name })),
  };
}

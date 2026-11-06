import 'server-only';

import { log } from '@/lib/log';
import type { InterestStatus } from '@/lib/offerings/schemas';
import { createServerSupabase } from '@/lib/supabase/server';

export type AdminOffering = {
  id: string;
  slug: string;
  kind: 'workshop' | 'consultation';
  title: string;
  domain: string | null;
  category: string | null;
  ageMin: number | null;
  ageMax: number | null;
  audience: string | null;
  goal: string | null;
  description: string | null;
  durationNote: string | null;
  priceNote: string | null;
  notes: string | null;
  source: string;
  status: 'draft' | 'published';
  interestsOpen: number;
};

export type AdminInterest = {
  id: string;
  offeringTitle: string;
  guardianName: string;
  guardianPhone: string | null;
  childName: string | null;
  note: string | null;
  status: InterestStatus;
  createdAt: string;
};

export type OfferingsAdminData = {
  offerings: AdminOffering[];
  interests: AdminInterest[];
};

/** كل العروض (مسودات ومنشورة) واهتمامات أولياء الأمور المفتوحة. RLS تقصرها على الصلاحيات. null = تعذّر التحميل. */
export async function getOfferingsAdminData(): Promise<OfferingsAdminData | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const [offerings, interests] = await Promise.all([
    supabase
      .from('offerings')
      .select(
        'id, slug, kind, title, domain, category, age_min, age_max, audience, goal, description, duration_note, price_note, notes, source, status',
      )
      .order('sort_order', { ascending: true }),
    supabase
      .from('offering_interests')
      .select(
        'id, offering_id, note, status, created_at, offerings(title), guardian:user_profiles!offering_interests_guardian_id_fkey(full_name, phone), child_profiles(full_name)',
      )
      .order('created_at', { ascending: false })
      .limit(300),
  ]);
  if (offerings.error || interests.error) {
    log.error('getOfferingsAdminData failed', {
      code: offerings.error?.code ?? interests.error?.code,
    });
    return null;
  }

  const openByOffering = new Map<string, number>();
  for (const i of interests.data) {
    if (i.status !== 'closed') {
      openByOffering.set(i.offering_id, (openByOffering.get(i.offering_id) ?? 0) + 1);
    }
  }

  return {
    offerings: offerings.data.map((o) => ({
      id: o.id,
      slug: o.slug,
      kind: o.kind as AdminOffering['kind'],
      title: o.title,
      domain: o.domain,
      category: o.category,
      ageMin: o.age_min,
      ageMax: o.age_max,
      audience: o.audience,
      goal: o.goal,
      description: o.description,
      durationNote: o.duration_note,
      priceNote: o.price_note,
      notes: o.notes,
      source: o.source,
      status: o.status as AdminOffering['status'],
      interestsOpen: openByOffering.get(o.id) ?? 0,
    })),
    interests: interests.data
      .filter((i) => i.status !== 'closed')
      .map((i) => ({
        id: i.id,
        offeringTitle: i.offerings?.title ?? '—',
        guardianName: i.guardian?.full_name ?? '—',
        guardianPhone: i.guardian?.phone ?? null,
        childName: i.child_profiles?.full_name ?? null,
        note: i.note,
        status: i.status as InterestStatus,
        createdAt: i.created_at,
      })),
  };
}

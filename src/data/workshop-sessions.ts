import 'server-only';

import { log } from '@/lib/log';
import { createPublicSupabase } from '@/lib/supabase/public';

export type PublicWorkshopSession = {
  id: string;
  offeringId: string;
  startsAt: string;
  durationMinutes: number;
  capacity: number;
  seatsLeft: number;
  priceEgp: number;
  host: string;
  guest: string | null;
  guestBio: string | null;
};

/**
 * المواعيد القادمة لورش منشورة مع المقاعد المتبقية لحظة الطلب (لا تخزين: المقاعد تتغير مع كل حجز).
 * تُقرأ عبر دالة عامة في القاعدة. null = تعذّر التحميل.
 */
export async function getPublicWorkshopSessions(): Promise<PublicWorkshopSession[] | null> {
  const supabase = createPublicSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('public_workshop_sessions');
  if (error) {
    log.error('getPublicWorkshopSessions failed', { code: error.code });
    return null;
  }
  return data.map((s) => ({
    id: s.id,
    offeringId: s.offering_id,
    startsAt: s.starts_at,
    durationMinutes: s.duration_minutes,
    capacity: s.capacity,
    seatsLeft: s.seats_left,
    priceEgp: Number(s.price_egp),
    host: s.host_name,
    guest: s.guest_name,
    guestBio: s.guest_bio,
  }));
}

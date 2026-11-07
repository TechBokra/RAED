import 'server-only';

import { log } from '@/lib/log';
import type { InterestStatus } from '@/lib/offerings/schemas';
import type { WorkshopBookingStatus } from '@/lib/offerings/workshops';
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

export type AdminWorkshopSession = {
  id: string;
  offeringId: string;
  startsAt: string;
  durationMinutes: number;
  capacity: number;
  seatsTaken: number;
  awaitingReview: number;
  priceEgp: number;
  /** حساب القائم على الورشة (قد يكون null إن حُذف حسابه) واسمه المعروض. */
  hostId: string | null;
  host: string;
  guest: string | null;
  guestBio: string | null;
  status: 'scheduled' | 'cancelled';
  cancelledReason: string | null;
};

export type AdminWorkshopBooking = {
  id: string;
  sessionId: string;
  offeringTitle: string;
  startsAt: string;
  status: WorkshopBookingStatus;
  amount: number;
  paymentMethod: string | null;
  holdExpiresAt: string;
  createdAt: string;
  guardianName: string;
  guardianPhone: string | null;
  childName: string | null;
  cancelledReason: string | null;
  /** رابط مؤقت (5 دقائق) لإيصال الحجز بانتظار التأكيد فقط. */
  receiptUrl: string | null;
};

/** مواعيد الورش (كل الحالات). الدالة في القاعدة تتحقق من الصلاحية. null = تعذّر التحميل. */
export async function getWorkshopSessionsAdmin(): Promise<AdminWorkshopSession[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('admin_workshop_sessions');
  if (error) {
    log.error('getWorkshopSessionsAdmin failed', { code: error.code });
    return null;
  }
  return data.map((s) => ({
    id: s.id,
    offeringId: s.offering_id,
    startsAt: s.starts_at,
    durationMinutes: s.duration_minutes,
    capacity: s.capacity,
    seatsTaken: s.seats_taken,
    awaitingReview: s.awaiting_review,
    priceEgp: Number(s.price_egp),
    hostId: s.host_id,
    host: s.host_name,
    guest: s.guest_name,
    guestBio: s.guest_bio,
    status: s.status as AdminWorkshopSession['status'],
    cancelledReason: s.cancelled_reason,
  }));
}

/** حجوزات الورش (لمن يملك صلاحية تأكيد الدفع)، وبانتظار التأكيد أولًا، مع رابط مؤقت للإيصال. */
export async function getWorkshopBookingsAdmin(): Promise<AdminWorkshopBooking[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('admin_workshop_bookings');
  if (error) {
    log.error('getWorkshopBookingsAdmin failed', { code: error.code });
    return null;
  }
  return Promise.all(
    data.map(async (b) => {
      let receiptUrl: string | null = null;
      if (b.status === 'awaiting_verification' && b.receipt_path) {
        const signed = await supabase.storage.from('receipts').createSignedUrl(b.receipt_path, 300);
        receiptUrl = signed.data?.signedUrl ?? null;
      }
      return {
        id: b.booking_id,
        sessionId: b.session_id,
        offeringTitle: b.offering_title,
        startsAt: b.starts_at,
        status: b.status as WorkshopBookingStatus,
        amount: Number(b.amount),
        paymentMethod: b.payment_method,
        holdExpiresAt: b.hold_expires_at,
        createdAt: b.created_at,
        guardianName: b.guardian_name,
        guardianPhone: b.guardian_phone,
        childName: b.child_name,
        cancelledReason: b.cancelled_reason,
        receiptUrl,
      } satisfies AdminWorkshopBooking;
    }),
  );
}

export type WorkshopHostOption = { id: string; name: string; isSuperAdmin: boolean };

/** من يصلح قائمًا على ورشة: إداريو الفريق والمشرفون النشطون (دالة القاعدة تتحقق من الصلاحية). */
export async function getWorkshopHostOptions(): Promise<WorkshopHostOption[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('admin_workshop_hosts');
  if (error) {
    log.error('getWorkshopHostOptions failed', { code: error.code });
    return null;
  }
  return data.map((h) => ({ id: h.id, name: h.full_name, isSuperAdmin: h.role === 'super_admin' }));
}

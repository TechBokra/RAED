import 'server-only';

import type { PaymentInstructions } from '@/data/guardian/enrollment';
import { PAYMENT_SETTING_KEYS } from '@/lib/enrollment/schemas';
import { log } from '@/lib/log';
import type { WorkshopBookingStatus } from '@/lib/offerings/workshops';
import { createServerSupabase } from '@/lib/supabase/server';

export type MyWorkshopBooking = {
  id: string;
  status: WorkshopBookingStatus;
  amount: number;
  holdExpiresAt: string;
  paymentMethod: string | null;
  offeringTitle: string;
  startsAt: string;
  durationMinutes: number;
  host: string;
  guest: string | null;
  sessionStatus: 'scheduled' | 'cancelled';
  childName: string | null;
  /** بانتظار الدفع ومهلته سارية الآن (وإلا فقد المقعد ويلزم حجز جديد). */
  holdActive: boolean;
};

export type MyWorkshopBookings = {
  bookings: MyWorkshopBooking[];
  instructions: PaymentInstructions;
};

function settingText(rows: Array<{ key: string; value: unknown }>, key: string): string | null {
  const v = rows.find((r) => r.key === key)?.value;
  return typeof v === 'string' && v.trim() !== '' ? v : null;
}

/** حجوزات ولي الأمر في الورش (عبر دالة القاعدة) وبيانات التحويل المعلنة. null = تعذّر التحميل. */
export async function getMyWorkshopBookings(): Promise<MyWorkshopBookings | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const [bookings, settings] = await Promise.all([
    supabase.rpc('my_workshop_bookings'),
    supabase
      .from('site_settings')
      .select('key, value')
      .in('key', [PAYMENT_SETTING_KEYS.instapay, PAYMENT_SETTING_KEYS.vodafoneCash]),
  ]);
  if (bookings.error) {
    log.error('getMyWorkshopBookings failed', { code: bookings.error.code });
    return null;
  }
  const rows = settings.data ?? [];
  const now = new Date().getTime();
  return {
    bookings: bookings.data.map((b) => ({
      id: b.booking_id,
      status: b.status as WorkshopBookingStatus,
      amount: Number(b.amount),
      holdExpiresAt: b.hold_expires_at,
      paymentMethod: b.payment_method,
      offeringTitle: b.offering_title,
      startsAt: b.starts_at,
      durationMinutes: b.duration_minutes,
      host: b.host_name,
      guest: b.guest_name,
      sessionStatus: b.session_status as MyWorkshopBooking['sessionStatus'],
      childName: b.child_name,
      holdActive: new Date(b.hold_expires_at).getTime() > now,
    })),
    instructions: {
      instapay: settingText(rows, PAYMENT_SETTING_KEYS.instapay),
      vodafoneCash: settingText(rows, PAYMENT_SETTING_KEYS.vodafoneCash),
    },
  };
}

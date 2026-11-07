'use server';

import { revalidatePath } from 'next/cache';

import { requirePermission } from '@/lib/auth/session';
import { cairoLocalToIso } from '@/lib/cairo-time';
import { dbFail } from '@/lib/db-errors';
import { formOptional, formString, parseInput } from '@/lib/forms';
import {
  addWorkshopSessionSchema,
  cancelWorkshopBookingSchema,
  cancelWorkshopSessionSchema,
  decideWorkshopBookingSchema,
  updateWorkshopSessionSchema,
} from '@/lib/offerings/workshops';
import { invalidatePublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

function revalidateWorkshops() {
  invalidatePublic(PUBLIC_TAGS.offerings);
  revalidatePath('/workshops');
  revalidatePath('/admin/offerings');
  revalidatePath('/admin');
  revalidatePath('/account');
}

function sessionFormFields(formData: FormData) {
  return {
    startsAt: cairoLocalToIso(formString(formData, 'startsLocal')) ?? '',
    durationMinutes: formString(formData, 'durationMinutes'),
    capacity: formString(formData, 'capacity'),
    priceEgp: formString(formData, 'priceEgp') || '0',
    hostId: formString(formData, 'hostId'),
    guest: formOptional(formData, 'guest'),
    guestBio: formOptional(formData, 'guestBio'),
  };
}

/** القيم كما يتوقعها الـRPC: النص الفارغ يعني «بلا ضيف». */
function rpcSessionArgs(d: {
  startsAt: string;
  durationMinutes: number;
  capacity: number;
  priceEgp: number;
  hostId: string;
  guest: string | undefined;
  guestBio: string | undefined;
}) {
  return {
    p_starts_at: d.startsAt,
    p_duration: d.durationMinutes,
    p_capacity: d.capacity,
    p_price: d.priceEgp,
    p_host_id: d.hostId,
    p_guest: d.guest ?? '',
    p_guest_bio: d.guestBio ?? '',
  };
}

/** إضافة موعد لورشة (وقت، مدة، سعة، سعر، القائم على الورشة، ضيف اختياري). */
export async function addWorkshopSessionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const parsed = parseInput(addWorkshopSessionSchema, {
    offeringId: formString(formData, 'offeringId'),
    ...sessionFormFields(formData),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_add_workshop_session', {
    p_offering: parsed.data.offeringId,
    ...rpcSessionArgs(parsed.data),
  });
  if (error) return dbFail('addWorkshopSession failed', error);
  revalidateWorkshops();
  return ok({ message: 'أُضيف الموعد.' });
}

/** تعديل موعد قائم؛ يُخطَر المحجوزون إن تغيّر الوقت. */
export async function updateWorkshopSessionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const parsed = parseInput(updateWorkshopSessionSchema, {
    sessionId: formString(formData, 'sessionId'),
    ...sessionFormFields(formData),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_update_workshop_session', {
    p_id: parsed.data.sessionId,
    ...rpcSessionArgs(parsed.data),
  });
  if (error) return dbFail('updateWorkshopSession failed', error);
  revalidateWorkshops();
  return ok({ message: 'حُفظ التعديل.' });
}

/** إلغاء موعد بسبب؛ تُلغى حجوزاته ويُخطَر أصحابها. */
export async function cancelWorkshopSessionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageContent');
  const parsed = parseInput(cancelWorkshopSessionSchema, {
    sessionId: formString(formData, 'sessionId'),
    reason: formString(formData, 'reason'),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { data, error } = await supabase.rpc('admin_cancel_workshop_session', {
    p_id: parsed.data.sessionId,
    p_reason: parsed.data.reason,
  });
  if (error) return dbFail('cancelWorkshopSession failed', error);
  revalidateWorkshops();
  return ok({ message: `أُلغي الموعد وأُلغيت ${data} حجزًا وأُخطر أصحابها.` });
}

/** تأكيد إيصال حجز أو رفضه (الرفض يعيد الحجز لمهلة دفع جديدة). */
export async function decideWorkshopBookingAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canConfirmPayments');
  const parsed = parseInput(decideWorkshopBookingSchema, {
    bookingId: formString(formData, 'bookingId'),
    decision: formString(formData, 'decision'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) return parsed;
  const approve = parsed.data.decision === 'approve';
  if (!approve && !parsed.data.note) return fail('اكتب سبب الرفض ليصل لولي الأمر.', 'note');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_decide_workshop_booking', {
    p_booking: parsed.data.bookingId,
    p_approve: approve,
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });
  if (error) return dbFail('decideWorkshopBooking failed', error);
  revalidateWorkshops();
  return ok({ message: approve ? 'تأكد الحجز.' : 'رُفض الإيصال وأُبلغ ولي الأمر.' });
}

/** إلغاء حجز بسبب (لما بعد الدفع أو لأي سبب إداري)؛ الاسترداد قرار بشري خارج المنصة. */
export async function cancelWorkshopBookingAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canConfirmPayments');
  const parsed = parseInput(cancelWorkshopBookingSchema, {
    bookingId: formString(formData, 'bookingId'),
    reason: formString(formData, 'reason'),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_cancel_workshop_booking', {
    p_booking: parsed.data.bookingId,
    p_reason: parsed.data.reason,
  });
  if (error) return dbFail('cancelWorkshopBooking failed', error);
  revalidateWorkshops();
  return ok({ message: 'أُلغي الحجز وأُبلغ ولي الأمر.' });
}

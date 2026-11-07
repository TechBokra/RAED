'use server';

import { randomUUID } from 'node:crypto';

import { revalidatePath } from 'next/cache';

import { requireGuardianAccount } from '@/lib/auth/session';
import { dbFail } from '@/lib/db-errors';
import { checkReceiptFile } from '@/lib/enrollment/schemas';
import { formOptional, formString, parseInput } from '@/lib/forms';
import { log } from '@/lib/log';
import {
  bookWorkshopSchema,
  cancelOwnBookingSchema,
  submitWorkshopReceiptSchema,
} from '@/lib/offerings/workshops';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

function revalidateBookings() {
  revalidatePath('/account/workshops');
  revalidatePath('/account');
  revalidatePath('/admin/offerings');
}

/** حجز مقعد (يُخصم فورًا). السعر صفر يؤكد الحجز، وغيره يحجز المقعد 24 ساعة لحين رفع الإيصال. */
export async function bookWorkshopAction(
  _prev: ActionState<{ message: string; booked: true }>,
  formData: FormData,
): Promise<ActionState<{ message: string; booked: true }>> {
  await requireGuardianAccount();
  const parsed = parseInput(bookWorkshopSchema, {
    sessionId: formString(formData, 'sessionId'),
    childId: formOptional(formData, 'childId'),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('book_workshop', {
    p_session: parsed.data.sessionId,
    ...(parsed.data.childId ? { p_child: parsed.data.childId } : {}),
  });
  if (error) return dbFail('bookWorkshop failed', error);
  revalidateBookings();
  return ok({ message: 'حُجز مقعدك.', booked: true });
}

/** رفع إيصال حجز: الملف في مجلد الولي ثم تسليمه عبر دالة القاعدة (التي تتحقق من المسار والملكية والمهلة). */
export async function submitWorkshopReceiptAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requireGuardianAccount();
  const parsed = parseInput(submitWorkshopReceiptSchema, {
    bookingId: formString(formData, 'bookingId'),
    method: formString(formData, 'method'),
  });
  if (!parsed.success) return parsed;

  const raw = formData.get('receipt');
  const file = raw instanceof File ? raw : null;
  const checked = checkReceiptFile(file);
  if (!checked.ok || !file) {
    return fail(checked.ok ? 'اختر صورة الإيصال' : checked.error, 'receipt');
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const path = `${profile.id}/${parsed.data.bookingId}/${randomUUID()}.${checked.ext}`;
  const upload = await supabase.storage
    .from('receipts')
    .upload(path, file, { contentType: file.type, upsert: false });
  if (upload.error) {
    log.error('workshop receipt upload failed');
    return fail('تعذّر رفع الملف. حاول مرة أخرى.');
  }

  const { error } = await supabase.rpc('submit_workshop_receipt', {
    p_booking: parsed.data.bookingId,
    p_method: parsed.data.method,
    p_path: path,
  });
  if (error) return dbFail('submitWorkshopReceipt failed', error);
  revalidateBookings();
  return ok({ message: 'وصلنا الإيصال. سنراجعه ونؤكد مقعدك قريبًا.' });
}

/** إلغاء حجز لم يُدفع بعد فيعود المقعد؛ بعد الدفع يتم عبر الدعم. */
export async function cancelOwnWorkshopBookingAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireGuardianAccount();
  const parsed = parseInput(cancelOwnBookingSchema, {
    bookingId: formString(formData, 'bookingId'),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('cancel_workshop_booking', {
    p_booking: parsed.data.bookingId,
  });
  if (error) return dbFail('cancelOwnWorkshopBooking failed', error);
  revalidateBookings();
  return ok({ message: 'أُلغي الحجز وعاد المقعد.' });
}

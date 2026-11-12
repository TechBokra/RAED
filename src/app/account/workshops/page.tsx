import type { Metadata } from 'next';
import Link from 'next/link';

import {
  cancelOwnWorkshopBookingAction,
  submitWorkshopReceiptAction,
} from '@/actions/workshop-booking';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { ReceiptForm } from '@/components/forms/ReceiptForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getMyWorkshopBookings, type MyWorkshopBooking } from '@/data/guardian-workshops';
import { requireGuardianAccount } from '@/lib/auth/session';
import { formatCairoDateTime, formatEgp } from '@/lib/format';
import { WORKSHOP_BOOKING_STATUS_LABELS } from '@/lib/offerings/workshops';

export const metadata: Metadata = { title: 'حجوزات الورش | رائد' };

function statusText(b: MyWorkshopBooking): string {
  if (b.sessionStatus === 'cancelled') return 'أُلغي الموعد';
  if (b.status === 'pending_payment' && !b.holdActive) return 'انتهت مهلة الدفع';
  return WORKSHOP_BOOKING_STATUS_LABELS[b.status];
}

export default async function WorkshopBookingsPage() {
  await requireGuardianAccount();
  const data = await getMyWorkshopBookings();
  if (!data) return <LoadError what="حجوزاتك" />;

  const hasInstructions = Boolean(data.instructions.instapay || data.instructions.vodafoneCash);
  const upcoming = data.bookings.filter((b) => b.status !== 'cancelled');
  const rest = data.bookings.filter((b) => b.status === 'cancelled');

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold">حجوزات الورش</h1>
        <p className="text-sm text-raed-green/70">
          المقعد المحجوز بانتظار الدفع يبقى لك 24 ساعة، ثم يعود للمتاحين إن لم يصلنا إيصال.{' '}
          <Link href="/workshops" className="font-bold text-raed-orange-deep hover:underline">
            تصفح الورش
          </Link>
        </p>
      </header>

      {data.bookings.length === 0 ? (
        <EmptyState>لا حجوزات بعد. تصفح الورش واحجز مقعدًا في موعد قادم.</EmptyState>
      ) : null}

      {upcoming.map((b) => {
        const needsPayment =
          b.status === 'pending_payment' && b.holdActive && b.sessionStatus === 'scheduled';
        return (
          <article key={b.id} className={`${cardClass} space-y-3`}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="font-bold">{b.offeringTitle}</h2>
              <span className="rounded-full bg-raed-sand px-2.5 py-0.5 text-xs font-bold">
                {statusText(b)}
              </span>
            </div>
            <p className="text-sm">
              {formatCairoDateTime(b.startsAt)} · {b.durationMinutes} دقيقة · يقدّمها {b.host}
              {b.guest ? ` بحضور ${b.guest}` : ''}
            </p>
            <p className="text-xs text-raed-green/70">
              {b.childName ? `الابن: ${b.childName} · ` : ''}
              {b.amount > 0 ? formatEgp(b.amount) : 'مجانية'}
            </p>

            {b.status === 'awaiting_verification' ? (
              <p role="status" className="rounded-xl bg-raed-sand px-4 py-3 text-sm">
                وصلنا إيصالك ونراجعه. سنؤكد مقعدك ونُعلمك.
              </p>
            ) : null}
            {b.status === 'pending_payment' && !b.holdActive ? (
              <p role="status" className="rounded-xl bg-raed-orange-light px-4 py-3 text-sm">
                انتهت مهلة الدفع. إن بقيت مقاعد يمكنك رفع الإيصال الآن، وإلا احجز من جديد.
              </p>
            ) : null}

            {needsPayment || (b.status === 'pending_payment' && b.sessionStatus === 'scheduled') ? (
              <div className="space-y-4 border-t border-raed-green/10 pt-4">
                {needsPayment ? (
                  <p className="text-sm">
                    المقعد محجوز لك حتى <strong>{formatCairoDateTime(b.holdExpiresAt)}</strong>.
                    حوّل {formatEgp(b.amount)} ثم أرسل الإيصال.
                  </p>
                ) : null}
                {hasInstructions ? (
                  <ul className="space-y-1 text-sm">
                    {data.instructions.instapay ? (
                      <li>
                        إنستاباي: <span dir="ltr">{data.instructions.instapay}</span>
                      </li>
                    ) : null}
                    {data.instructions.vodafoneCash ? (
                      <li>
                        فودافون كاش: <span dir="ltr">{data.instructions.vodafoneCash}</span>
                      </li>
                    ) : null}
                  </ul>
                ) : (
                  <p role="status" className="rounded-xl bg-raed-orange-light px-4 py-3 text-sm">
                    لم تُضبط بيانات التحويل بعد. تواصل مع الدعم قبل التحويل.
                  </p>
                )}
                <ReceiptForm action={submitWorkshopReceiptAction} workshopBookingId={b.id} />
                <AdminActionForm
                  action={cancelOwnWorkshopBookingAction}
                  hidden={{ bookingId: b.id }}
                  label="إلغاء الحجز"
                  tone="neutral"
                  confirmMessage="سيُلغى الحجز ويعود المقعد. متابعة؟"
                />
              </div>
            ) : null}
          </article>
        );
      })}

      {rest.length > 0 ? (
        <details className={cardClass}>
          <summary className="cursor-pointer font-bold">حجوزات ملغاة ({rest.length})</summary>
          <ul className="mt-3 space-y-2 text-sm">
            {rest.map((b) => (
              <li key={b.id}>
                {b.offeringTitle} · {formatCairoDateTime(b.startsAt)}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

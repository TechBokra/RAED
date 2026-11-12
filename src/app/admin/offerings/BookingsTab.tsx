import Link from 'next/link';

import { cancelWorkshopBookingAction, decideWorkshopBookingAction } from '@/actions/workshops';
import { DecisionForm } from '@/components/admin/DecisionForm';
import { ReasonActionForm } from '@/components/admin/ReasonActionForm';
import { EmptyState } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { WhatsAppLink } from '@/components/ui/WhatsAppLink';
import { type AdminWorkshopBooking } from '@/data/admin/offerings';
import { formatCairoDateTime, formatEgp } from '@/lib/format';
import {
  WORKSHOP_BOOKING_STATUS_LABELS,
  WORKSHOP_PAYMENT_METHOD_LABELS,
} from '@/lib/offerings/workshops';

import { href, PAGE_SIZE, Pager } from './shared';

const BOOKING_FILTERS = [
  'awaiting_verification',
  'pending_payment',
  'confirmed',
  'cancelled',
] as const;

export function BookingsTab({
  bookings,
  status,
  page,
}: {
  bookings: AdminWorkshopBooking[];
  status: string | undefined;
  page: number;
}) {
  const active = BOOKING_FILTERS.find((f) => f === status);
  const filtered = active ? bookings.filter((b) => b.status === active) : bookings;
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);
  const shown = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <nav aria-label="تصفية الحجوزات" className="flex flex-wrap gap-2 text-sm">
        <Link
          href={href({ tab: 'bookings' })}
          className={`rounded-full px-3 py-1 ${!active ? 'bg-raed-sand font-bold' : 'border border-raed-green/20'}`}
        >
          الكل ({bookings.length})
        </Link>
        {BOOKING_FILTERS.map((f) => (
          <Link
            key={f}
            href={href({ tab: 'bookings', status: f })}
            className={`rounded-full px-3 py-1 ${active === f ? 'bg-raed-sand font-bold' : 'border border-raed-green/20'}`}
          >
            {WORKSHOP_BOOKING_STATUS_LABELS[f]} ({bookings.filter((b) => b.status === f).length})
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? (
        <EmptyState>لا حجوزات في هذا القسم.</EmptyState>
      ) : (
        shown.map((b) => (
          <article key={b.id} className={`${cardClass} space-y-2`}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="font-bold">{b.offeringTitle}</p>
              <span className="rounded-full bg-raed-sand px-2.5 py-0.5 text-xs font-bold">
                {WORKSHOP_BOOKING_STATUS_LABELS[b.status]}
              </span>
              <span className="ms-auto text-xs text-raed-green/70">
                {formatCairoDateTime(b.startsAt)}
              </span>
            </div>
            <p className="text-sm">
              ولي الأمر: <span className="font-semibold">{b.guardianName}</span>
              {b.childName ? ` · الابن: ${b.childName}` : ''}
              {b.guardianPhone ? (
                <>
                  {' · '}
                  <WhatsAppLink
                    phone={b.guardianPhone}
                    message="السلام عليكم، بخصوص حجزك في ورش رائد."
                  />
                </>
              ) : null}
            </p>
            <p className="text-xs text-raed-green/70">
              {b.amount > 0 ? formatEgp(b.amount) : 'مجاني'}
              {b.paymentMethod
                ? ` · ${WORKSHOP_PAYMENT_METHOD_LABELS[b.paymentMethod as keyof typeof WORKSHOP_PAYMENT_METHOD_LABELS] ?? b.paymentMethod}`
                : ''}
              {b.status === 'pending_payment'
                ? ` · المقعد محجوز حتى ${formatCairoDateTime(b.holdExpiresAt)}`
                : ''}
              {b.status === 'cancelled' && b.cancelledReason ? ` · ${b.cancelledReason}` : ''}
            </p>
            {b.status === 'awaiting_verification' ? (
              <div className="space-y-2 rounded-xl bg-raed-sand/40 p-3">
                {b.receiptUrl ? (
                  <a
                    href={b.receiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-semibold text-raed-orange-deep underline"
                  >
                    عرض الإيصال (الرابط مؤقت)
                  </a>
                ) : (
                  <p className="text-xs text-raed-green/70">
                    تعذّر فتح الإيصال الآن؛ أعد تحميل الصفحة.
                  </p>
                )}
                <DecisionForm
                  action={decideWorkshopBookingAction}
                  hidden={{ bookingId: b.id }}
                  noteLabel="ملاحظة (مطلوبة عند الرفض، وتصل لولي الأمر)"
                  approveLabel="تأكيد الحجز"
                  rejectLabel="رفض الإيصال"
                  confirmApprove="هل وصلك المبلغ فعلًا؟ سيتأكد المقعد."
                />
              </div>
            ) : null}
            {b.status !== 'cancelled' ? (
              <details>
                <summary className="cursor-pointer text-xs font-semibold text-raed-green/80">
                  إلغاء الحجز
                </summary>
                <div className="mt-2">
                  <ReasonActionForm
                    action={cancelWorkshopBookingAction}
                    hidden={{ bookingId: b.id }}
                    label="إلغاء الحجز"
                    placeholder="سبب الإلغاء (يصل لولي الأمر)"
                    confirmMessage="سيُلغى الحجز ويعود المقعد. الاسترداد (إن لزم) يتم خارج المنصة. متابعة؟"
                  />
                </div>
              </details>
            ) : null}
          </article>
        ))
      )}

      <Pager
        page={current}
        pages={pages}
        build={(p) => href({ tab: 'bookings', status: active, b: p > 1 ? String(p) : undefined })}
      />
    </div>
  );
}

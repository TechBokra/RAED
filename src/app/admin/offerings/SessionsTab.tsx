import {
  addWorkshopSessionAction,
  cancelWorkshopSessionAction,
  updateWorkshopSessionAction,
} from '@/actions/workshops';
import { ReasonActionForm } from '@/components/admin/ReasonActionForm';
import { WorkshopSessionForm } from '@/components/admin/WorkshopSessionForm';
import { EmptyState } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { type AdminWorkshopSession, type WorkshopHostOption } from '@/data/admin-offerings';
import { isoToCairoLocal } from '@/lib/cairo-time';
import { formatCairoDateTime, formatEgp } from '@/lib/format';

export function SessionsTab({
  sessions,
  workshops,
  titleById,
  hosts,
}: {
  sessions: AdminWorkshopSession[];
  workshops: { id: string; title: string }[];
  titleById: Map<string, string>;
  hosts: WorkshopHostOption[];
}) {
  const now = new Date().getTime();
  const upcoming = sessions
    .filter((s) => s.status === 'scheduled' && new Date(s.startsAt).getTime() > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = sessions.filter((s) => !upcoming.includes(s));

  return (
    <div className="space-y-5">
      <details className={cardClass} open={sessions.length === 0}>
        <summary className="cursor-pointer font-bold">إضافة موعد ورشة</summary>
        <div className="mt-4">
          <WorkshopSessionForm
            action={addWorkshopSessionAction}
            offerings={workshops}
            hosts={hosts}
          />
          <p className="mt-3 text-xs text-raed-green/70">
            عند الحجز يُخصم المقعد فورًا ويُحجز 24 ساعة لحين رفع إيصال الدفع، ثم يعود تلقائيًا إن لم
            يصل. السعر صفر يعني حجزًا مؤكدًا بلا دفع.
          </p>
        </div>
      </details>

      <section aria-label="المواعيد القادمة" className="space-y-3">
        <h2 className="text-lg font-bold">القادمة ({upcoming.length})</h2>
        {upcoming.length === 0 ? (
          <EmptyState>لا مواعيد قادمة. أضف موعدًا لورشة منشورة ليظهر للجمهور.</EmptyState>
        ) : (
          upcoming.map((s) => (
            <SessionCard
              key={s.id}
              session={s}
              title={titleById.get(s.offeringId) ?? '—'}
              hosts={hosts}
            />
          ))
        )}
      </section>

      {past.length > 0 ? (
        <details className={cardClass}>
          <summary className="cursor-pointer font-bold">منتهية أو ملغاة ({past.length})</summary>
          <ul className="mt-3 space-y-2 text-sm">
            {past.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold">{titleById.get(s.offeringId) ?? '—'}</span>
                <span className="text-raed-green/70">{formatCairoDateTime(s.startsAt)}</span>
                <span className="text-raed-green/70">
                  {s.status === 'cancelled'
                    ? `ملغى${s.cancelledReason ? ` — ${s.cancelledReason}` : ''}`
                    : `حجز ${s.seatsTaken} من ${s.capacity}`}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function SessionCard({
  session: s,
  title,
  hosts,
}: {
  session: AdminWorkshopSession;
  title: string;
  hosts: WorkshopHostOption[];
}) {
  const left = Math.max(s.capacity - s.seatsTaken, 0);
  return (
    <article className={`${cardClass} space-y-3`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="font-bold">{title}</p>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
            left === 0 ? 'bg-raed-orange text-raed-green' : 'bg-raed-sand'
          }`}
        >
          {left === 0 ? 'اكتملت المقاعد' : `متبقٍ ${left} من ${s.capacity}`}
        </span>
        {s.awaitingReview > 0 ? (
          <span className="text-xs font-bold text-raed-orange-deep">
            {s.awaitingReview} إيصال يحتاج مراجعة
          </span>
        ) : null}
      </div>
      <p className="text-sm">
        {formatCairoDateTime(s.startsAt)} · {s.durationMinutes} دقيقة ·{' '}
        {s.priceEgp > 0 ? formatEgp(s.priceEgp) : 'مجاني'}
      </p>
      <p className="text-sm text-raed-green/85">
        القائم على الورشة: <span className="font-semibold">{s.host}</span>
        {s.guest ? (
          <>
            {' · '}الضيف: <span className="font-semibold">{s.guest}</span>
          </>
        ) : null}
      </p>
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-raed-green">
          تعديل أو إلغاء
        </summary>
        <div className="mt-3 space-y-4">
          <WorkshopSessionForm
            action={updateWorkshopSessionAction}
            hosts={hosts}
            initial={{
              sessionId: s.id,
              startsLocal: isoToCairoLocal(s.startsAt),
              durationMinutes: s.durationMinutes,
              capacity: s.capacity,
              priceEgp: s.priceEgp,
              hostId: s.hostId,
              guest: s.guest,
              guestBio: s.guestBio,
            }}
          />
          <ReasonActionForm
            action={cancelWorkshopSessionAction}
            hidden={{ sessionId: s.id }}
            label="إلغاء الموعد"
            placeholder="سبب الإلغاء (يصل للمحجوزين)"
            confirmMessage="سيُلغى الموعد وكل حجوزاته ويُخطر أصحابها. متابعة؟"
          />
        </div>
      </details>
    </article>
  );
}

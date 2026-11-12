'use client';

import { CalendarClock, Mic2, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useState } from 'react';

import { bookWorkshopAction } from '@/actions/workshop-booking';
import { FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { PublicWorkshopSession } from '@/data/commerce/workshop-sessions';
import { formatCairoDateTime, formatEgp } from '@/lib/format';
import { useOfferingViewer } from '@/lib/offerings/viewer-client';

// طلب واحد للمواعيد مشترك بين كل بطاقات الصفحة. المقاعد حيّة فلا نحتفظ بالنتيجة بين التنقلات.
let pending: Promise<PublicWorkshopSession[]> | null = null;
function loadSessions(): Promise<PublicWorkshopSession[]> {
  pending ??= fetch('/api/workshop-sessions', { cache: 'no-store' })
    .then((r) => (r.ok ? (r.json() as Promise<{ sessions: PublicWorkshopSession[] }>) : null))
    .then((j) => j?.sessions ?? [])
    .catch(() => [] as PublicWorkshopSession[]);
  return pending;
}

function useSessions(): PublicWorkshopSession[] | null {
  const [sessions, setSessions] = useState<PublicWorkshopSession[] | null>(null);
  useEffect(() => {
    let alive = true;
    void loadSessions().then((s) => {
      if (alive) setSessions(s);
    });
    return () => {
      alive = false;
      pending = null;
    };
  }, []);
  return sessions;
}

function BookForm({
  session,
  kids,
  childRequired,
}: {
  session: PublicWorkshopSession;
  kids: { id: string; fullName: string }[];
  childRequired: boolean;
}) {
  const router = useRouter();
  const [state, formAction, busy] = useActionState(bookWorkshopAction, null);

  useEffect(() => {
    if (state?.success) router.push('/account/workshops');
  }, [state, router]);

  const needsChildButNone = childRequired && kids.length === 0;
  return (
    <form action={formAction} className="mt-3 space-y-3 border-t border-raed-green/10 pt-3">
      <input type="hidden" name="sessionId" value={session.id} />
      {kids.length > 0 ? (
        <label className="block text-sm font-semibold">
          لأي من أبنائك؟
          <select
            name="childId"
            required={childRequired}
            defaultValue=""
            className={`${inputClass} mt-1`}
          >
            <option value="" disabled={childRequired}>
              {childRequired ? 'اختر الابن' : 'بدون تحديد'}
            </option>
            {kids.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {needsChildButNone ? (
        <p className="text-sm text-raed-green/80">
          أضف ابنك أولًا من{' '}
          <Link
            href="/account/children/new"
            className="font-bold text-raed-orange-deep hover:underline"
          >
            هنا
          </Link>{' '}
          ثم عد للحجز.
        </p>
      ) : null}
      <p className="text-xs text-raed-green/70">
        {session.priceEgp > 0
          ? 'يُحجز مقعدك 24 ساعة، وتؤكده بتحويل المبلغ ورفع الإيصال في الخطوة التالية.'
          : 'الحجز مجاني ويتأكد فورًا.'}
      </p>
      <FormMessage state={state} />
      <button type="submit" disabled={busy || needsChildButNone} className={primaryButton}>
        {busy ? 'لحظة…' : session.priceEgp > 0 ? 'احجز مقعدًا' : 'احجز مجانًا'}
      </button>
    </form>
  );
}

function SessionRow({
  session,
  childRequired,
}: {
  session: PublicWorkshopSession;
  childRequired: boolean;
}) {
  const viewer = useOfferingViewer();
  const [open, setOpen] = useState(false);
  const full = session.seatsLeft <= 0;

  return (
    <li className="rounded-xl bg-raed-sand/50 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-bold">
        <span className="inline-flex items-center gap-1">
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
          {formatCairoDateTime(session.startsAt)}
        </span>
        <span className="font-semibold text-raed-green/70">{session.durationMinutes} دقيقة</span>
        <span className="ms-auto text-raed-orange-deep">
          {session.priceEgp > 0 ? formatEgp(session.priceEgp) : 'مجانية'}
        </span>
      </div>
      <p className="mt-1.5 inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-raed-green/85">
        <span className="inline-flex items-center gap-1">
          <Mic2 className="h-3.5 w-3.5" aria-hidden="true" />
          يقدّمها {session.host}
        </span>
        {session.guest ? <span>بحضور الضيف {session.guest}</span> : null}
      </p>
      {session.guest && session.guestBio ? (
        <p className="mt-1 text-xs text-raed-green/70">{session.guestBio}</p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <span
          className={`inline-flex items-center gap-1 text-xs font-bold ${
            full ? 'text-red-700' : session.seatsLeft <= 3 ? 'text-raed-orange-deep' : ''
          }`}
        >
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          {full ? 'اكتملت المقاعد' : `متبقٍ ${session.seatsLeft} من ${session.capacity} مقعدًا`}
        </span>
        {full ? null : viewer.kind === 'guardian' ? (
          open ? (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs font-bold text-raed-green/70 hover:underline"
            >
              إخفاء
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="rounded-lg bg-raed-orange px-4 py-1.5 text-xs font-bold text-raed-green transition hover:bg-raed-orange/90"
            >
              احجز مقعدًا
            </button>
          )
        ) : viewer.kind === 'student' ? (
          <Link
            href={`/student/requests/new?kind=workshop&session=${session.id}`}
            className="rounded-lg bg-raed-orange px-4 py-1.5 text-xs font-bold text-raed-green transition hover:bg-raed-orange/90"
          >
            اطلبها من ولي أمرك
          </Link>
        ) : viewer.kind === 'other' ? (
          <span className="text-xs text-raed-green/70">الحجز لأولياء الأمور.</span>
        ) : (
          <Link
            href={`/login?next=${encodeURIComponent('/workshops')}`}
            className="text-xs font-bold text-raed-orange-deep hover:underline"
          >
            سجّل الدخول كولي أمر للحجز
          </Link>
        )}
      </div>
      {open && viewer.kind === 'guardian' ? (
        <BookForm session={session} kids={viewer.children} childRequired={childRequired} />
      ) : null}
    </li>
  );
}

/** مواعيد الورشة القادمة بمقاعدها المتبقية وزر الحجز. لا يُرسم شيء إن لم تُجدول مواعيد. */
export function WorkshopSessionsSlot({
  offeringId,
  childRequired,
}: {
  offeringId: string;
  /** الورشة لفئة عمرية: يلزم اختيار الابن ليُتحقق من عمره. */
  childRequired: boolean;
}) {
  const sessions = useSessions();
  const mine = (sessions ?? []).filter((s) => s.offeringId === offeringId);
  if (mine.length === 0) return null;
  return (
    <div className="mt-4 space-y-2">
      <p className="text-sm font-extrabold">المواعيد القادمة</p>
      <ul className="space-y-2">
        {mine.map((s) => (
          <SessionRow key={s.id} session={s} childRequired={childRequired} />
        ))}
      </ul>
    </div>
  );
}

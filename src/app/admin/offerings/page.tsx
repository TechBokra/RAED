import type { Metadata } from 'next';
import Link from 'next/link';

import {
  importOfferingsAction,
  setInterestStatusAction,
  setOfferingStatusAction,
} from '@/actions/offerings';
import {
  addWorkshopSessionAction,
  cancelWorkshopBookingAction,
  cancelWorkshopSessionAction,
  decideWorkshopBookingAction,
  updateWorkshopSessionAction,
} from '@/actions/workshops';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { DecisionForm } from '@/components/admin/DecisionForm';
import { ReasonActionForm } from '@/components/admin/ReasonActionForm';
import { WorkshopSessionForm } from '@/components/admin/WorkshopSessionForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass, compactInputClass, smallPrimaryButton } from '@/components/ui/styles';
import { WhatsAppLink } from '@/components/ui/WhatsAppLink';
import { getActiveInstructors } from '@/data/admin-instructors';
import {
  type AdminOffering,
  type AdminWorkshopBooking,
  type AdminWorkshopSession,
  getOfferingsAdminData,
  getWorkshopBookingsAdmin,
  getWorkshopSessionsAdmin,
} from '@/data/admin-offerings';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { isoToCairoLocal } from '@/lib/cairo-time';
import { formatCairoDate, formatCairoDateTime, formatEgp } from '@/lib/format';
import { DOMAIN_LABELS } from '@/lib/labels';
import {
  ageRangeLabel,
  INTEREST_STATUS_LABELS,
  OFFERING_KIND_LABELS,
} from '@/lib/offerings/schemas';
import {
  type CatalogFilter,
  pageCatalog,
  WORKSHOP_BOOKING_STATUS_LABELS,
  WORKSHOP_PAYMENT_METHOD_LABELS,
} from '@/lib/offerings/workshops';

export const metadata: Metadata = { title: 'الورش والاستشارات | إدارة رائد' };

const PAGE_SIZE = 15;
const TABS = ['sessions', 'bookings', 'interests', 'catalog'] as const;
type Tab = (typeof TABS)[number];

type Props = {
  searchParams: Promise<{
    tab?: string;
    kind?: string;
    status?: string;
    q?: string;
    p?: string;
    b?: string;
  }>;
};

function href(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const qs = sp.toString();
  return qs ? `/admin/offerings?${qs}` : '/admin/offerings';
}

export default async function AdminOfferingsPage({ searchParams }: Props) {
  await requirePermission('canManageContent');
  const sp = await searchParams;
  const canPay = await hasPermission('canConfirmPayments');
  const canUsers = await hasPermission('canManageUsers');

  const [data, sessions, bookings, instructors] = await Promise.all([
    getOfferingsAdminData(),
    getWorkshopSessionsAdmin(),
    canPay ? getWorkshopBookingsAdmin() : Promise.resolve([] as AdminWorkshopBooking[]),
    getActiveInstructors(),
  ]);
  if (!data || !sessions || !bookings) return <LoadError what="الورش" />;

  const tab: Tab =
    TABS.includes(sp.tab as Tab) && (sp.tab !== 'bookings' || canPay)
      ? (sp.tab as Tab)
      : 'sessions';
  const published = data.offerings.filter((o) => o.status === 'published').length;
  const awaiting = bookings.filter((b) => b.status === 'awaiting_verification').length;
  const upcomingCount = sessions.filter(
    (s) => s.status === 'scheduled' && new Date(s.startsAt) > new Date(),
  ).length;
  const titleById = new Map(data.offerings.map((o) => [o.id, o.title]));
  const hostSuggestions = (instructors ?? []).map((i) => i.displayName);

  const tabs: { id: Tab; label: string; count?: number; alert?: boolean }[] = [
    { id: 'sessions', label: 'المواعيد', count: upcomingCount },
    ...(canPay
      ? [{ id: 'bookings' as const, label: 'الحجوزات', count: awaiting, alert: awaiting > 0 }]
      : []),
    { id: 'interests', label: 'الاهتمامات', count: data.interests.length },
    { id: 'catalog', label: 'الكتالوج', count: data.offerings.length },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">الورش والخدمات الاستشارية</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {published} من {data.offerings.length} منشورة للجمهور. لا يظهر موعد للجمهور إلا لورشة
          منشورة.
        </p>
      </div>

      <nav aria-label="أقسام الصفحة" className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={href({ tab: t.id })}
            aria-current={t.id === tab ? 'page' : undefined}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              t.id === tab
                ? 'bg-raed-green text-white'
                : 'border border-raed-green/30 text-raed-green hover:bg-raed-sand/50'
            }`}
          >
            {t.label}
            {t.count ? (
              <span
                className={`ms-1.5 rounded-full px-1.5 text-xs ${
                  t.alert ? 'bg-raed-orange text-white' : 'bg-raed-sand text-raed-green'
                }`}
              >
                {t.count}
              </span>
            ) : null}
          </Link>
        ))}
      </nav>

      {tab === 'sessions' ? (
        <SessionsTab
          sessions={sessions}
          workshops={data.offerings
            .filter((o) => o.kind === 'workshop')
            .map((o) => ({
              id: o.id,
              title: o.status === 'published' ? o.title : `${o.title} (مسودة)`,
            }))}
          titleById={titleById}
          hostSuggestions={hostSuggestions}
        />
      ) : null}
      {tab === 'bookings' && canPay ? (
        <BookingsTab bookings={bookings} status={sp.status} page={Number(sp.b) || 1} />
      ) : null}
      {tab === 'interests' ? <InterestsTab data={data} canUsers={canUsers} /> : null}
      {tab === 'catalog' ? (
        <CatalogTab
          offerings={data.offerings}
          filter={{
            kind: sp.kind === 'workshop' || sp.kind === 'consultation' ? sp.kind : undefined,
            status: sp.status === 'draft' || sp.status === 'published' ? sp.status : undefined,
            q: sp.q,
          }}
          page={Number(sp.p) || 1}
        />
      ) : null}
    </div>
  );
}

// ── المواعيد ─────────────────────────────────────────────────────

function SessionsTab({
  sessions,
  workshops,
  titleById,
  hostSuggestions,
}: {
  sessions: AdminWorkshopSession[];
  workshops: { id: string; title: string }[];
  titleById: Map<string, string>;
  hostSuggestions: string[];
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
            hostSuggestions={hostSuggestions}
            uid="new"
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
              hostSuggestions={hostSuggestions}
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
  hostSuggestions,
}: {
  session: AdminWorkshopSession;
  title: string;
  hostSuggestions: string[];
}) {
  const left = Math.max(s.capacity - s.seatsTaken, 0);
  return (
    <article className={`${cardClass} space-y-3`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="font-bold">{title}</p>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
            left === 0 ? 'bg-raed-orange text-white' : 'bg-raed-sand'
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
            hostSuggestions={hostSuggestions}
            uid={s.id}
            initial={{
              sessionId: s.id,
              startsLocal: isoToCairoLocal(s.startsAt),
              durationMinutes: s.durationMinutes,
              capacity: s.capacity,
              priceEgp: s.priceEgp,
              host: s.host,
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

// ── الحجوزات ─────────────────────────────────────────────────────

const BOOKING_FILTERS = [
  'awaiting_verification',
  'pending_payment',
  'confirmed',
  'cancelled',
] as const;

function BookingsTab({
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

// ── الاهتمامات ───────────────────────────────────────────────────

function InterestsTab({
  data,
  canUsers,
}: {
  data: NonNullable<Awaited<ReturnType<typeof getOfferingsAdminData>>>;
  canUsers: boolean;
}) {
  if (data.interests.length === 0) return <EmptyState>لا اهتمامات مفتوحة.</EmptyState>;
  return (
    <div className="space-y-3">
      {data.interests.map((i) => (
        <article key={i.id} className={`${cardClass} space-y-2`}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="font-bold">{i.offeringTitle}</p>
            <span className="rounded-full bg-raed-sand px-2.5 py-0.5 text-xs font-bold">
              {INTEREST_STATUS_LABELS[i.status]}
            </span>
            <time className="ms-auto text-xs text-raed-green/70" dateTime={i.createdAt}>
              {formatCairoDate(i.createdAt)}
            </time>
          </div>
          <p className="text-sm">
            ولي الأمر: <span className="font-semibold">{i.guardianName}</span>
            {i.childName ? ` · الابن: ${i.childName}` : ''}
            {i.guardianPhone ? (
              <>
                {' · '}
                <WhatsAppLink
                  phone={i.guardianPhone}
                  message={'السلام عليكم، بخصوص اهتمامك بورش رائد.'}
                />
              </>
            ) : null}
          </p>
          {i.note ? <p className="text-sm">ملاحظته: {i.note}</p> : null}
          {canUsers ? (
            <div className="flex flex-wrap gap-2">
              {i.status === 'new' ? (
                <AdminActionForm
                  action={setInterestStatusAction}
                  hidden={{ interestId: i.id, status: 'contacted' }}
                  label="تم التواصل"
                  tone="neutral"
                />
              ) : null}
              <AdminActionForm
                action={setInterestStatusAction}
                hidden={{ interestId: i.id, status: 'closed' }}
                label="إغلاق"
                tone="neutral"
              />
            </div>
          ) : null}
        </article>
      ))}
    </div>
  );
}

// ── الكتالوج ─────────────────────────────────────────────────────

function CatalogTab({
  offerings,
  filter,
  page,
}: {
  offerings: AdminOffering[];
  filter: CatalogFilter;
  page: number;
}) {
  const result = pageCatalog(offerings, filter, page, PAGE_SIZE);
  const base = {
    tab: 'catalog',
    kind: filter.kind,
    status: filter.status,
    q: filter.q || undefined,
  };

  return (
    <div className="space-y-4">
      <form method="get" action="/admin/offerings" className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="tab" value="catalog" />
        <label className="text-xs font-semibold">
          بحث
          <input
            name="q"
            type="search"
            defaultValue={filter.q ?? ''}
            placeholder="عنوان أو تصنيف"
            className={`${compactInputClass} mt-1`}
          />
        </label>
        <label className="text-xs font-semibold">
          النوع
          <select
            name="kind"
            defaultValue={filter.kind ?? ''}
            className={`${compactInputClass} mt-1`}
          >
            <option value="">الكل</option>
            <option value="workshop">ورش</option>
            <option value="consultation">خدمات استشارية</option>
          </select>
        </label>
        <label className="text-xs font-semibold">
          الحالة
          <select
            name="status"
            defaultValue={filter.status ?? ''}
            className={`${compactInputClass} mt-1`}
          >
            <option value="">الكل</option>
            <option value="published">منشور</option>
            <option value="draft">مسودة</option>
          </select>
        </label>
        <button type="submit" className={smallPrimaryButton}>
          تصفية
        </button>
        <AdminActionForm
          action={importOfferingsAction}
          hidden={{}}
          label="استيراد الناقص من ملفات المشروع"
          tone="neutral"
          confirmMessage="يضيف الناقص فقط كمسودات ولا ينشر شيئًا. متابعة؟"
        />
      </form>

      <p className="text-sm text-raed-green/70">
        {result.total} نتيجة. الأسعار المقترحة تظهر داخل كل عنصر للإدارة فقط.
      </p>

      {result.items.length === 0 ? (
        <EmptyState>لا نتائج. غيّر التصفية أو اضغط «استيراد» إن كان الكتالوج فارغًا.</EmptyState>
      ) : (
        <ul className="divide-y divide-raed-green/10 rounded-2xl border border-raed-green/10 bg-white">
          {result.items.map((o) => {
            const age = ageRangeLabel(o.ageMin, o.ageMax);
            const isPublished = o.status === 'published';
            return (
              <li key={o.id} className="space-y-1.5 p-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="font-bold">{o.title}</p>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      isPublished ? 'bg-raed-green text-white' : 'bg-raed-sand'
                    }`}
                  >
                    {isPublished ? 'منشور' : 'مسودة'}
                  </span>
                  {o.interestsOpen > 0 ? (
                    <span className="text-xs font-bold text-raed-orange-deep">
                      {o.interestsOpen} اهتمام مفتوح
                    </span>
                  ) : null}
                  <span className="ms-auto">
                    <AdminActionForm
                      action={setOfferingStatusAction}
                      hidden={{ offeringId: o.id, status: isPublished ? 'draft' : 'published' }}
                      label={isPublished ? 'إلغاء النشر' : 'نشر'}
                      tone={isPublished ? 'neutral' : 'primary'}
                      {...(isPublished
                        ? {}
                        : { confirmMessage: 'سيظهر هذا العرض للجمهور في صفحة الورش. متابعة؟' })}
                    />
                  </span>
                </div>
                <p className="text-xs text-raed-green/70">
                  {OFFERING_KIND_LABELS[o.kind]}
                  {o.domain ? ` · ${DOMAIN_LABELS[o.domain] ?? o.domain}` : ''}
                  {age ? ` · ${age}` : ''}
                  {o.category ? ` · ${o.category}` : ''}
                </p>
                {(o.goal ?? o.description) || o.priceNote ? (
                  <details>
                    <summary className="cursor-pointer text-xs font-semibold text-raed-green/80">
                      التفاصيل
                    </summary>
                    {(o.goal ?? o.description) ? (
                      <p className="mt-1 text-sm text-raed-green/85">{o.goal ?? o.description}</p>
                    ) : null}
                    {o.priceNote ? (
                      <p className="mt-1 text-xs text-raed-green/70">
                        للإدارة فقط — السعر المقترح: {o.priceNote}
                      </p>
                    ) : null}
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <Pager
        page={result.page}
        pages={result.pages}
        build={(p) => href({ ...base, p: p > 1 ? String(p) : undefined })}
      />
    </div>
  );
}

function Pager({
  page,
  pages,
  build,
}: {
  page: number;
  pages: number;
  build: (p: number) => string;
}) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="التنقل بين الصفحات" className="flex items-center justify-center gap-3 text-sm">
      {page > 1 ? (
        <Link href={build(page - 1)} className="font-semibold underline">
          السابق
        </Link>
      ) : null}
      <span className="text-raed-green/70">
        صفحة {page} من {pages}
      </span>
      {page < pages ? (
        <Link href={build(page + 1)} className="font-semibold underline">
          التالي
        </Link>
      ) : null}
    </nav>
  );
}

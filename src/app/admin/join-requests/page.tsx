import type { Metadata } from 'next';

import { acceptJoinRequestAction, reviewJoinRequestAction } from '@/actions/join-requests';
import { JoinRequestActions } from '@/components/admin/JoinRequestActions';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getJoinRequests, type JoinRequestRow } from '@/data/admin-join-requests';
import { ageBandLabel } from '@/lib/age';
import { requirePermission } from '@/lib/auth/session';
import {
  DEGREE_LABELS,
  REQUEST_STATUS_LABELS,
  TECH_SKILL_LABELS,
} from '@/lib/join-requests/schemas';
import { DOMAIN_LABELS } from '@/lib/labels';
import { buildWhatsAppLink } from '@/lib/whatsapp';

export const metadata: Metadata = { title: 'طلبات انضمام المدربين | إدارة رائد' };

const STATUS_TONE: Record<string, string> = {
  new: 'bg-raed-orange/15 text-raed-orange',
  reviewing: 'bg-raed-sand text-raed-green',
  accepted: 'bg-raed-green text-white',
  rejected: 'bg-red-100 text-red-700',
};

const dateFormat = new Intl.DateTimeFormat('ar-EG', {
  timeZone: 'Africa/Cairo',
  dateStyle: 'medium',
});

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[10rem_1fr]">
      <dt className="text-xs font-semibold text-raed-green/70">{label}</dt>
      <dd className="min-w-0 break-words text-sm">{children}</dd>
    </div>
  );
}

function RequestCard({ r }: { r: JoinRequestRow }) {
  const list = (values: string[], map?: (v: string) => string) =>
    values.length ? values.map((v) => (map ? map(v) : v)).join('، ') : '—';
  const open = r.status === 'new' || r.status === 'reviewing';

  return (
    <details
      className="group rounded-2xl border border-raed-green/10 bg-white"
      open={r.status === 'new'}
    >
      <summary className="flex min-h-12 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 p-4">
        <span className="font-bold">{r.fullName}</span>
        <span className="text-sm text-raed-green/70">{r.city}</span>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_TONE[r.status] ?? ''}`}
        >
          {REQUEST_STATUS_LABELS[r.status]}
        </span>
        <time className="ms-auto text-xs text-raed-green/60" dateTime={r.createdAt}>
          {dateFormat.format(new Date(r.createdAt))}
        </time>
      </summary>

      <div className="space-y-5 border-t border-raed-green/10 p-4">
        <dl className="space-y-2">
          <Row label="الهاتف">
            <a
              href={buildWhatsAppLink(
                r.phone,
                `السلام عليكم ${r.fullName}، بخصوص طلب انضمامك مدربًا في رائد.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              className="inline-block py-1 font-bold text-raed-orange hover:underline"
            >
              +{r.phone}
            </a>
          </Row>
          <Row label="البريد">
            <span dir="ltr" className="break-all">
              {r.email}
            </span>
          </Row>
          <Row label="تاريخ الميلاد">{r.birthDate}</Row>
          <Row label="المؤهل">
            {DEGREE_LABELS[r.degree] ?? r.degree} · {r.major} · {r.university} ({r.graduationYear})
          </Row>
          <Row label="الخبرة">
            {r.hasExperience ? `${r.experienceYears ?? 0} سنوات` : 'لا خبرة سابقة'}
            {r.experienceDescription ? ` — ${r.experienceDescription}` : ''}
          </Row>
          {r.hasExperience ? (
            <Row label="فئات خبرته">
              {list(r.experienceAgeBands, (v) => ageBandLabel(v as never))}
            </Row>
          ) : null}
          <Row label="المجالات">{list(r.domains, (v) => DOMAIN_LABELS[v] ?? v)}</Row>
          <Row label="الفئات المفضّلة">
            {list(r.preferredAgeBands, (v) => ageBandLabel(v as never))}
          </Row>
          <Row label="المهارات التقنية">{list(r.techSkills, (v) => TECH_SKILL_LABELS[v] ?? v)}</Row>
          {r.reviewNote ? <Row label="ملاحظة المراجعة">{r.reviewNote}</Row> : null}
        </dl>

        {open || r.status === 'accepted' ? (
          <JoinRequestActions
            requestId={r.id}
            status={r.status}
            acceptAction={acceptJoinRequestAction}
            reviewAction={reviewJoinRequestAction}
          />
        ) : null}
      </div>
    </details>
  );
}

export default async function JoinRequestsPage() {
  await requirePermission('canManageInstructors');
  const requests = await getJoinRequests();
  if (!requests) return <LoadError what="طلبات الانضمام" />;

  const openCount = requests.filter((r) => r.status === 'new' || r.status === 'reviewing').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">طلبات انضمام المدربين</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {openCount} طلب مفتوح. «قبول» ينشئ حساب المدرب بسر مؤقت ويجهّز رسالة واتساب إلى هاتفه؛ ثم
          يكمل تدريبه واعتماده من صفحة «المدربون».
        </p>
      </div>
      {requests.length === 0 ? (
        <EmptyState>لا طلبات بعد. تظهر هنا الطلبات المقدّمة من صفحة «انضم كمدرب».</EmptyState>
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <RequestCard key={r.id} r={r} />
          ))}
        </div>
      )}
    </div>
  );
}

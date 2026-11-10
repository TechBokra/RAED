import { setInterestStatusAction } from '@/actions/offerings';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { EmptyState } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { WhatsAppLink } from '@/components/ui/WhatsAppLink';
import { type getOfferingsAdminData } from '@/data/admin-offerings';
import { formatCairoDate } from '@/lib/format';
import { INTEREST_STATUS_LABELS } from '@/lib/offerings/schemas';

export function InterestsTab({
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

import type { Metadata } from 'next';

import {
  importOfferingsAction,
  setInterestStatusAction,
  setOfferingStatusAction,
} from '@/actions/offerings';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getOfferingsAdminData } from '@/data/admin-offerings';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { DOMAIN_LABELS } from '@/lib/labels';
import {
  ageRangeLabel,
  INTEREST_STATUS_LABELS,
  OFFERING_KIND_LABELS,
} from '@/lib/offerings/schemas';
import { buildWhatsAppLink } from '@/lib/whatsapp';

export const metadata: Metadata = { title: 'الورش والاستشارات | إدارة رائد' };

const dateFormat = new Intl.DateTimeFormat('ar-EG', {
  timeZone: 'Africa/Cairo',
  dateStyle: 'medium',
});

export default async function AdminOfferingsPage() {
  await requirePermission('canManageContent');
  const [data, canUsers] = await Promise.all([
    getOfferingsAdminData(),
    hasPermission('canManageUsers'),
  ]);
  if (!data) return <LoadError what="الورش" />;

  const published = data.offerings.filter((o) => o.status === 'published').length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">الورش والخدمات الاستشارية</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {data.offerings.length} عنصرًا، منها {published} منشورة للجمهور. المستورد يبدأ مسودة؛ انشر
          ما تريد فقط. الأسعار المقترحة تظهر هنا للإدارة ولا تُعرض للجمهور.
        </p>
        <div className="mt-3">
          <AdminActionForm
            action={importOfferingsAction}
            hidden={{}}
            label="استيراد الكتالوج من ملفات المشروع"
            tone="neutral"
            confirmMessage="يضيف الناقص فقط كمسودات ولا ينشر شيئًا. متابعة؟"
          />
        </div>
      </div>

      <section aria-label="طلبات الاهتمام" className="space-y-3">
        <h2 className="text-lg font-bold">اهتمامات أولياء الأمور ({data.interests.length})</h2>
        {data.interests.length === 0 ? (
          <EmptyState>لا اهتمامات مفتوحة.</EmptyState>
        ) : (
          data.interests.map((i) => (
            <article key={i.id} className={`${cardClass} space-y-2`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="font-bold">{i.offeringTitle}</p>
                <span className="rounded-full bg-raed-sand px-2.5 py-0.5 text-xs font-bold">
                  {INTEREST_STATUS_LABELS[i.status]}
                </span>
                <time className="ms-auto text-xs text-raed-green/60" dateTime={i.createdAt}>
                  {dateFormat.format(new Date(i.createdAt))}
                </time>
              </div>
              <p className="text-sm">
                ولي الأمر: <span className="font-semibold">{i.guardianName}</span>
                {i.childName ? ` · الابن: ${i.childName}` : ''}
                {i.guardianPhone ? (
                  <>
                    {' · '}
                    <a
                      href={buildWhatsAppLink(
                        i.guardianPhone,
                        'السلام عليكم، بخصوص اهتمامك بورش رائد.',
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="font-bold text-raed-orange hover:underline"
                    >
                      +{i.guardianPhone}
                    </a>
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
          ))
        )}
      </section>

      <section aria-label="الكتالوج" className="space-y-3">
        <h2 className="text-lg font-bold">الكتالوج</h2>
        {data.offerings.length === 0 ? (
          <EmptyState>الكتالوج فارغ. اضغط «استيراد الكتالوج» لتحميل المسودات.</EmptyState>
        ) : (
          data.offerings.map((o) => {
            const age = ageRangeLabel(o.ageMin, o.ageMax);
            const isPublished = o.status === 'published';
            return (
              <article key={o.id} className={`${cardClass} space-y-2`}>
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
                </div>
                <p className="text-xs text-raed-green/70">
                  {OFFERING_KIND_LABELS[o.kind]}
                  {o.domain ? ` · ${DOMAIN_LABELS[o.domain] ?? o.domain}` : ''}
                  {age ? ` · ${age}` : ''}
                  {o.category ? ` · ${o.category}` : ''}
                </p>
                {(o.goal ?? o.description) ? (
                  <p className="text-sm text-raed-green/85">{o.goal ?? o.description}</p>
                ) : null}
                {o.priceNote ? (
                  <p className="text-xs text-raed-green/70">للإدارة فقط — السعر: {o.priceNote}</p>
                ) : null}
                <p className="text-xs text-raed-green/50">المصدر: {o.source}</p>
                <AdminActionForm
                  action={setOfferingStatusAction}
                  hidden={{ offeringId: o.id, status: isPublished ? 'draft' : 'published' }}
                  label={isPublished ? 'إلغاء النشر' : 'نشر للجمهور'}
                  tone={isPublished ? 'neutral' : 'primary'}
                  {...(isPublished
                    ? {}
                    : { confirmMessage: 'سيظهر هذا العرض للجمهور في صفحة الورش. متابعة؟' })}
                />
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}

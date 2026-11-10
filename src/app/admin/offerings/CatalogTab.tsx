import { importOfferingsAction, setOfferingStatusAction } from '@/actions/offerings';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { EmptyState } from '@/components/ui/PageStates';
import { compactInputClass, smallPrimaryButton } from '@/components/ui/styles';
import { type AdminOffering } from '@/data/admin-offerings';
import { DOMAIN_LABELS } from '@/lib/labels';
import { OFFERING_KIND_LABELS } from '@/lib/offerings/kind-labels';
import { ageRangeLabel } from '@/lib/offerings/schemas';
import { type CatalogFilter, pageCatalog } from '@/lib/offerings/workshops';

import { href, PAGE_SIZE, Pager } from './shared';

export function CatalogTab({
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

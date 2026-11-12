import type { Metadata } from 'next';

import { deleteFaqAction, saveFaqAction, setFaqPublishedAction } from '@/actions/admin/faq';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { EMPTY_FAQ, FaqForm } from '@/components/admin/FaqForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getAdminFaq } from '@/data/site/faq';
import { requirePermission } from '@/lib/auth/session';
import { FAQ_CATEGORIES } from '@/lib/site/faq-categories';

export const metadata: Metadata = { title: 'الأسئلة الشائعة | إدارة رائد' };

const CATEGORY_LABELS = new Map<string, string>(FAQ_CATEGORIES.map((c) => [c.id, c.label]));

export default async function AdminFaqPage() {
  await requirePermission('canManageContent');
  const items = await getAdminFaq();
  if (!items) return <LoadError what="الأسئلة الشائعة" />;
  const published = items.filter((i) => i.isPublished).length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">الأسئلة الشائعة</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {items.length} سؤالًا، منها {published} منشورة. المخفي لا يراه الزوار. راجع الأجوبة بما
          يوافق قرارات المنصة الحالية (الفئات العمرية، طرق الدفع، سياسة التأجيل).
        </p>
      </div>

      <details className={cardClass}>
        <summary className="cursor-pointer font-bold">+ سؤال جديد</summary>
        <div className="mt-4">
          <FaqForm action={saveFaqAction} initial={EMPTY_FAQ} />
        </div>
      </details>

      {items.length === 0 ? (
        <EmptyState>لا أسئلة بعد.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className={cardClass}>
              <p className="text-xs font-semibold text-raed-orange-deep">
                {CATEGORY_LABELS.get(item.category) ?? item.category} · ترتيب {item.sortOrder} ·{' '}
                {item.isPublished ? 'منشور' : 'مخفي'}
              </p>
              <p className="mt-1 font-bold">{item.question}</p>
              <p className="mt-1 line-clamp-2 text-sm text-raed-green/75">{item.answer}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <AdminActionForm
                  action={setFaqPublishedAction}
                  hidden={{ id: item.id, publish: item.isPublished ? 'false' : 'true' }}
                  label={item.isPublished ? 'إخفاء' : 'نشر'}
                  tone={item.isPublished ? 'neutral' : 'primary'}
                />
                <AdminActionForm
                  action={deleteFaqAction}
                  hidden={{ id: item.id }}
                  label="حذف"
                  tone="neutral"
                  confirmMessage="حذف السؤال نهائيًا؟"
                />
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-semibold text-raed-orange-deep">
                  تعديل
                </summary>
                <div className="mt-4">
                  <FaqForm
                    action={saveFaqAction}
                    initial={{
                      id: item.id,
                      category: item.category,
                      question: item.question,
                      answer: item.answer,
                      points: item.points,
                      sortOrder: item.sortOrder,
                    }}
                  />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

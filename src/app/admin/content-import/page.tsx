import type { Metadata } from 'next';
import Link from 'next/link';

import { previewContentImportAction } from '@/actions/admin/content-import';
import { ContentImportUploadForm } from '@/components/admin/ContentImportForms';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass, smallSecondaryButton } from '@/components/ui/styles';
import { getImportHistory } from '@/data/admin/content-import';
import { requirePermission } from '@/lib/auth/session';
import { IMPORT_STATUS_LABELS } from '@/lib/content-import/labels';
import { KINDS } from '@/lib/content-import/registry';
import { formatCairoDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'التغذية بالملفات | إدارة رائد' };
export const dynamic = 'force-dynamic';

const NOT_BY_FILE: { what: string; why: string }[] = [
  { what: 'الأسعار والخطط والخصومات', why: 'قرار مالي يُراجَع واحدًا واحدًا من صفحة الخطط.' },
  {
    what: 'الحسابات والأطفال والموافقات والمدفوعات والتقارير',
    why: 'بيانات شخصية وحساسة لا تمر بملفات.',
  },
  { what: 'الصور والإعلانات', why: 'تحتاج رفع صور (صفحة صور الموقع والإعلانات).' },
  { what: 'بنود القياس', why: 'مقياس علمي له قيود وعدد بنود محسوب؛ يبقى من صفحة القياس.' },
  {
    what: 'إعدادات رحلة الأسبوع (الهدف، النقاط، المستويات)',
    why: 'إعدادات لا محتوى؛ تُضبط من صفحة رحلة الأسبوع.',
  },
];

const AUTHORING_HREF = '/admin/content-import/download?mode=authoring';

const link = (kind: string, mode: 'template' | 'current', format: 'xlsx' | 'csv' = 'xlsx') =>
  `/admin/content-import/download?kind=${kind}&mode=${mode}&format=${format}`;

export default async function ContentImportPage() {
  await requirePermission('canManageContent');
  const history = await getImportHistory();
  if (!history) return <LoadError what="سجل الاستيراد" />;

  return (
    <div className="space-y-8">
      <div className="max-w-3xl">
        <h1 className="text-2xl font-bold">التغذية بالملفات</h1>
        <p className="mt-2 text-sm text-raed-green/70">
          أضف المحتوى وعدّله بالجملة: نزّل «المحتوى الحالي» أو القالب الفارغ، عدّل في Excel، ثم ارفع
          الملف. تظهر معاينة بعدد ما سيُضاف وما سيتعدّل وما سيُرفض لكل نوع، ولا يتغير شيء قبل أن
          تؤكد. الملف لا يحذف ولا ينشر ولا يعتمد مادة مراجَعة.
        </p>
      </div>

      <section aria-labelledby="kinds">
        <h2 id="kinds" className="text-lg font-bold">
          اختر نوع المحتوى
        </h2>
        <p className="mt-1 text-sm text-raed-green/70">
          لكل نوع صفحته: نموذج فارغ، والمحتوى الحالي كاملًا للمراجعة، ورفع الملف، ثم معاينة قبل
          الاعتماد.
        </p>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {KINDS.map((k) => (
            <li key={k.id} className={`${cardClass} flex flex-col !p-5`}>
              <h3 className="font-bold">{k.title}</h3>
              <p className="mt-1 text-xs text-raed-green/70">تظهر في: {k.appearsIn}</p>
              <p className="mt-2 text-xs text-raed-green/80">
                {k.gated
                  ? 'يدخل مسودة، وتغيير مضمون المعتمد يعيده مسودة'
                  : 'الجديد يدخل موقوفًا ما لم تكتب «نعم»'}
              </p>
              {k.id === 'pagetexts' ? (
                <p className="mt-2 text-xs font-semibold text-raed-orange-deep">
                  الأفضل تعديلها من الموقع مباشرة مع معاينة.
                </p>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2 self-start">
                {k.id === 'pagetexts' ? (
                  <Link
                    href="/admin/site-texts"
                    className="rounded-lg bg-raed-green px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-raed-green-light"
                  >
                    تحرير من الموقع
                  </Link>
                ) : null}
                <Link href={`/admin/content-import/kind/${k.id}`} className={smallSecondaryButton}>
                  {k.id === 'pagetexts' ? 'بالملفات (للجملة)' : 'فتح صفحة النوع'}
                </Link>
              </div>
            </li>
          ))}
        </ul>
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-semibold text-raed-orange-deep">
            ما لا يُغذّى بالملفات عمدًا
          </summary>
          <ul className="mt-2 space-y-1 text-raed-green/80">
            {NOT_BY_FILE.map((n) => (
              <li key={n.what}>
                <span className="font-semibold">{n.what}:</span> {n.why}
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section className={cardClass} aria-labelledby="bulk">
        <h2 id="bulk" className="text-lg font-bold">
          عدة أنواع في ملف واحد
        </h2>
        <p className="mt-1 text-sm text-raed-green/70">
          للنسخ الاحتياطي الشامل أو لتحرير أكثر من نوع معًا: ملف Excel بورقة لكل نوع. الأفضل في
          العمل اليومي أن تعمل من صفحة كل نوع على حدة.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a className={smallSecondaryButton} href={link('all', 'template')} download>
            قالب كل الأنواع
          </a>
          <a className={smallSecondaryButton} href={link('all', 'current')} download>
            المحتوى الحالي كله
          </a>
          <a className={smallSecondaryButton} href={AUTHORING_HREF} download>
            قالب تأليف التحديات الاحتياطية (مع الناقص لكل جلسة)
          </a>
        </div>
        <div className="mt-4 max-w-xl">
          <ContentImportUploadForm action={previewContentImportAction} />
        </div>
      </section>

      <section aria-labelledby="history">
        <h2 id="history" className="text-lg font-bold">
          آخر عمليات الرفع
        </h2>
        {history.length === 0 ? (
          <EmptyState>لا عمليات رفع بعد.</EmptyState>
        ) : (
          <ul className="mt-3 space-y-2">
            {history.map((h) => (
              <li
                key={h.id}
                className={`${cardClass} flex flex-wrap items-center justify-between gap-3 !p-4`}
              >
                <div>
                  <p className="font-semibold" dir="auto">
                    {h.fileName}
                  </p>
                  <p className="text-xs text-raed-green/70">{formatCairoDateTime(h.createdAt)}</p>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span className="font-semibold">{IMPORT_STATUS_LABELS[h.status]}</span>
                  <Link
                    href={`/admin/content-import/${h.id}`}
                    className="font-semibold text-raed-orange-deep hover:underline"
                  >
                    فتح
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

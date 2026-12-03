import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { previewContentImportAction } from '@/actions/admin/content-import';
import { ContentImportUploadForm } from '@/components/admin/ContentImportForms';
import { EmptyState } from '@/components/ui/PageStates';
import { cardClass, smallSecondaryButton } from '@/components/ui/styles';
import { getImportHistory } from '@/data/admin/content-import';
import { exportContent } from '@/data/content-import/content-import-export';
import { requirePermission } from '@/lib/auth/session';
import { IMPORT_STATUS_LABELS } from '@/lib/content-import/labels';
import { kindById } from '@/lib/content-import/registry';
import { formatCairoDateTime } from '@/lib/format';
import { pageGroups } from '@/lib/site-texts/admin';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ kind: string }>;
}): Promise<Metadata> {
  const { kind } = await params;
  return { title: `${kindById(kind)?.title ?? 'نوع محتوى'} | التغذية بالملفات | إدارة رائد` };
}

const download = (kind: string, mode: 'template' | 'current', format: 'xlsx' | 'csv') =>
  `/admin/content-import/download?kind=${kind}&mode=${mode}&format=${format}`;

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className={cardClass} aria-labelledby={`step-${n}`}>
      <h2 id={`step-${n}`} className="flex items-center gap-3 text-lg font-bold">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-raed-green text-sm text-white"
        >
          {n}
        </span>
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-sm">{children}</div>
    </section>
  );
}

/** نصوص الصفحات الأسهل تحريرها من الموقع نفسه مع معاينة؛ الملف للتحرير الجماعي والمراجعة خارج الموقع. */
function OnSiteEditingNote() {
  const groups = pageGroups();
  return (
    <aside
      className={`${cardClass} border-raed-orange/40 bg-raed-orange/10`}
      aria-labelledby="on-site"
    >
      <h2 id="on-site" className="text-lg font-bold">
        الأفضل: عدّل النصوص من الموقع مباشرة
      </h2>
      <p className="mt-2 text-sm text-raed-green/85">
        في «نصوص الموقع» تعدّل كل نص في مكانه وتنشره، وتعاين الصفحة بنصك غير المنشور قبل أن يراه
        الزوار، ولا حاجة لملف. استعمل الملف أدناه فقط للتحرير الجماعي أو لإرسال النصوص لمراجعة لغوية
        أو قانونية خارج الموقع.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          href="/admin/site-texts"
          className="rounded-lg bg-raed-green px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-raed-green-light"
        >
          فتح نصوص الموقع
        </Link>
        {groups.map((g) => (
          <Link key={g.page} href={`/admin/site-texts/${g.page}`} className={smallSecondaryButton}>
            {g.label}
          </Link>
        ))}
      </div>
    </aside>
  );
}

export default async function ContentKindPage({ params }: { params: Promise<{ kind: string }> }) {
  await requirePermission('canManageContent');
  const { kind: kindParam } = await params;
  const kind = kindById(kindParam);
  if (!kind) notFound();

  const [current, history] = await Promise.all([
    exportContent([kind]),
    getImportHistory(10, kind.id),
  ]);
  const count = current?.get(kind.id)?.length ?? null;
  const columns = kind.columns.filter((c) => !c.info);

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <Link href="/admin/content-import" className="text-sm font-semibold text-raed-orange-deep">
          → التغذية بالملفات
        </Link>
        <h1 className="mt-2 text-2xl font-bold">{kind.title}</h1>
        <p className="mt-2 text-sm text-raed-green/70">
          تظهر في: {kind.appearsIn}.{' '}
          {kind.gated
            ? 'مادة تمر بمراجعة: الجديد يدخل مسودة، وتغيير مضمون المعتمد يعيده مسودة.'
            : 'تتحكم أنت في تفعيلها بعمود «نعم/لا»؛ الجديد يدخل موقوفًا ما لم تكتب «نعم».'}
        </p>
      </div>

      {kind.id === 'pagetexts' ? <OnSiteEditingNote /> : null}

      <Step n={1} title="حمّل النموذج الفارغ">
        <p>
          ملف بالأعمدة المطلوبة وقوائم الاختيار وشرح لكل عمود. املأه بالمحتوى الجديد ثم ارفعه في
          الخطوة ٣.
        </p>
        <div className="flex flex-wrap gap-2">
          <a className={smallSecondaryButton} href={download(kind.id, 'template', 'xlsx')} download>
            نموذج Excel
          </a>
          <a className={smallSecondaryButton} href={download(kind.id, 'template', 'csv')} download>
            نموذج CSV
          </a>
        </div>
        <details>
          <summary className="cursor-pointer font-semibold text-raed-orange-deep">
            شرح الأعمدة ({columns.length})
          </summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[40rem] text-sm">
              <thead className="text-xs text-raed-green/70">
                <tr>
                  <th className="py-2 pe-3 text-start">العمود</th>
                  <th className="py-2 pe-3 text-start">مطلوب</th>
                  <th className="py-2 pe-3 text-start">الشرح</th>
                  <th className="py-2 pe-3 text-start">القيم المسموحة</th>
                  <th className="py-2 text-start">مثال</th>
                </tr>
              </thead>
              <tbody>
                {columns.map((c) => (
                  <tr key={c.key} className="border-t border-raed-green/10 align-top">
                    <td className="py-2 pe-3 font-semibold">{c.label}</td>
                    <td className="py-2 pe-3">{c.required ? 'نعم' : ''}</td>
                    <td className="py-2 pe-3">{c.help}</td>
                    <td className="py-2 pe-3 text-raed-green/80">{c.values?.join(' | ') ?? ''}</td>
                    <td className="py-2" dir="auto">
                      {c.example ?? ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Step>

      <Step n={2} title="حمّل المحتوى الحالي كاملًا للمراجعة">
        <p>
          {count === null
            ? 'تعذّرت قراءة المحتوى الحالي الآن.'
            : count === 0
              ? 'لا محتوى حاليًا لهذا النوع؛ ابدأ من النموذج الفارغ.'
              : `${count} صفًا بنفس أعمدة النموذج. أرسله للمراجعة اللغوية أو القانونية أو غيرها، وعدّل الخلايا فقط ثم ارفعه في الخطوة ٣.`}
        </p>
        <p className="text-raed-green/70">
          لا تغيّر عمود «المعرّف» ولا اسم الورقة ولا عناوين الأعمدة، ولا تحذف الصفوف (الحذف لا يتم
          بالملفات). نزّله قبل أي تعديل كبير فهو نسختك الاحتياطية.
        </p>
        <div className="flex flex-wrap gap-2">
          <a className={smallSecondaryButton} href={download(kind.id, 'current', 'xlsx')} download>
            المحتوى الحالي Excel
          </a>
          <a className={smallSecondaryButton} href={download(kind.id, 'current', 'csv')} download>
            المحتوى الحالي CSV
          </a>
        </div>
      </Step>

      <Step n={3} title="ارفع الملف">
        <div className="max-w-xl">
          <ContentImportUploadForm
            action={previewContentImportAction}
            kind={kind.id}
            sheetName={kind.sheet}
          />
        </div>
      </Step>

      <Step n={4} title="راجع قبل الاعتماد">
        <p>
          بعد الرفع تظهر معاينة بعدد ما سيُضاف وما سيتعدّل وما سيُرفض مع السبب، ولا يتغير شيء حتى
          تؤكد التطبيق من صفحة المعاينة.
        </p>
        {history === null ? (
          <p className="text-red-700">تعذّر تحميل السجل.</p>
        ) : history.length === 0 ? (
          <EmptyState>لا عمليات رفع لهذا النوع بعد.</EmptyState>
        ) : (
          <ul className="space-y-2">
            {history.map((h) => (
              <li
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-raed-sand/50 p-3"
              >
                <div>
                  <p className="font-semibold" dir="auto">
                    {h.fileName}
                  </p>
                  <p className="text-xs text-raed-green/70">{formatCairoDateTime(h.createdAt)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`font-semibold ${h.status === 'previewed' ? 'text-raed-orange-deep' : ''}`}
                  >
                    {h.status === 'previewed' ? 'بانتظار اعتمادك' : IMPORT_STATUS_LABELS[h.status]}
                  </span>
                  <Link
                    href={`/admin/content-import/${h.id}`}
                    className="font-semibold text-raed-orange-deep hover:underline"
                  >
                    {h.status === 'previewed' ? 'راجع واعتمد' : 'فتح'}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Step>
    </div>
  );
}

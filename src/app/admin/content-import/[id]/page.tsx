import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { applyContentImportAction } from '@/actions/admin/content-import';
import { ContentImportApplyForm } from '@/components/admin/ContentImportForms';
import { LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getImportDetail } from '@/data/admin/content-import';
import { requirePermission } from '@/lib/auth/session';
import { IMPORT_STATUS_LABELS, TOTAL_LABELS } from '@/lib/content-import/labels';
import { kindById } from '@/lib/content-import/registry';
import { formatCairoDateTime } from '@/lib/format';
import { isUuid } from '@/lib/ids';

export const metadata: Metadata = { title: 'معاينة الاستيراد | إدارة رائد' };
export const dynamic = 'force-dynamic';

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: 'warn' | 'good' | undefined;
}) {
  const color =
    tone === 'warn' ? 'text-red-700' : tone === 'good' ? 'text-raed-green' : 'text-raed-green';
  return (
    <div className="rounded-xl bg-raed-sand/60 px-4 py-3">
      <p className={`text-2xl font-bold tabular-nums ${color}`}>{value}</p>
      <p className="text-xs text-raed-green/70">{label}</p>
    </div>
  );
}

export default async function ContentImportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('canManageContent');
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const detail = await getImportDetail(id);
  if (detail === 'missing') notFound();
  if (!detail) return <LoadError what="الدفعة" />;

  const sum = detail.kinds.reduce(
    (a, k) => ({
      add: a.add + k.totals.add,
      update: a.update + k.totals.update,
      same: a.same + k.totals.same,
      reject: a.reject + k.totals.reject,
      revert: a.revert + k.totals.revert,
      activate: a.activate + k.totals.activate,
      deactivate: a.deactivate + k.totals.deactivate,
    }),
    { add: 0, update: 0, same: 0, reject: 0, revert: 0, activate: 0, deactivate: 0 },
  );
  const outcome = new Map((detail.outcome ?? []).map((o) => [o.kind, o]));
  const pending = detail.status === 'previewed';

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={
            detail.kinds.length === 1 && detail.kinds[0]
              ? `/admin/content-import/kind/${detail.kinds[0].kind}`
              : '/admin/content-import'
          }
          className="text-sm font-semibold text-raed-orange-deep"
        >
          →{' '}
          {detail.kinds.length === 1 && detail.kinds[0]
            ? (kindById(detail.kinds[0].kind)?.title ?? 'التغذية بالملفات')
            : 'التغذية بالملفات'}
        </Link>
        <h1 className="mt-2 text-2xl font-bold" dir="auto">
          {detail.fileName}
        </h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {IMPORT_STATUS_LABELS[detail.status]} · رُفع {formatCairoDateTime(detail.createdAt)}
          {detail.appliedAt ? ` · طُبّق ${formatCairoDateTime(detail.appliedAt)}` : ''}
        </p>
      </div>

      {detail.kinds.length === 0 ? (
        <p className={cardClass}>لا بيانات تعرض لهذه الدفعة.</p>
      ) : (
        <>
          <section
            aria-label="الإجماليات"
            className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7"
          >
            <Stat label={TOTAL_LABELS.add} value={sum.add} tone="good" />
            <Stat label={TOTAL_LABELS.update} value={sum.update} tone="good" />
            <Stat label={TOTAL_LABELS.same} value={sum.same} />
            <Stat
              label={TOTAL_LABELS.reject}
              value={sum.reject}
              tone={sum.reject > 0 ? 'warn' : undefined}
            />
            <Stat label={TOTAL_LABELS.revert} value={sum.revert} />
            <Stat label={TOTAL_LABELS.activate} value={sum.activate} />
            <Stat label={TOTAL_LABELS.deactivate} value={sum.deactivate} />
          </section>

          <section className={cardClass} aria-label="التفصيل لكل نوع">
            <h2 className="text-lg font-bold">لكل نوع محتوى</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[45rem] text-sm">
                <thead className="text-xs text-raed-green/70">
                  <tr>
                    <th className="py-2 text-start">النوع</th>
                    {(
                      [
                        'add',
                        'update',
                        'same',
                        'reject',
                        'revert',
                        'activate',
                        'deactivate',
                      ] as const
                    ).map((t) => (
                      <th key={t} className="py-2 text-start">
                        {TOTAL_LABELS[t]}
                      </th>
                    ))}
                    {detail.outcome ? <th className="py-2 text-start">النتيجة</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {detail.kinds.map((k) => {
                    const out = outcome.get(k.kind);
                    return (
                      <tr key={k.kind} className="border-t border-raed-green/10">
                        <td className="py-2 pe-3 font-semibold">
                          {kindById(k.kind)?.sheet ?? k.kind}
                        </td>
                        <td className="tabular-nums">{k.totals.add}</td>
                        <td className="tabular-nums">{k.totals.update}</td>
                        <td className="tabular-nums">{k.totals.same}</td>
                        <td
                          className={`tabular-nums ${k.totals.reject > 0 ? 'font-bold text-red-700' : ''}`}
                        >
                          {k.totals.reject}
                        </td>
                        <td className="tabular-nums">{k.totals.revert}</td>
                        <td className="tabular-nums">{k.totals.activate}</td>
                        <td className="tabular-nums">{k.totals.deactivate}</td>
                        {detail.outcome ? (
                          <td className="text-xs">
                            {out
                              ? `أُضيف ${out.added} · عُدّل ${out.updated}${out.failedTotal > 0 ? ` · تعذّر ${out.failedTotal}` : ''}`
                              : '—'}
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {detail.ignoredSheets.length > 0 ? (
              <p className="mt-3 text-xs text-raed-green/70">
                أوراق لم تُقرأ (أسماء غير معروفة): {detail.ignoredSheets.join('، ')}
              </p>
            ) : null}
          </section>

          {pending ? (
            <section className={cardClass}>
              <h2 className="text-lg font-bold">التطبيق</h2>
              <p className="mt-1 text-sm text-raed-green/70">
                المرفوض لا يُطبَّق ويبقى كما هو؛ صحّحه في الملف وارفعه من جديد. يُعاد التحقق من
                الحالة الراهنة عند التطبيق.
              </p>
              <div className="mt-3">
                <ContentImportApplyForm
                  action={applyContentImportAction}
                  importId={detail.id}
                  nothingToApply={sum.add + sum.update === 0}
                  revertCount={sum.revert}
                />
              </div>
            </section>
          ) : null}

          {detail.kinds.map((k) => {
            const spec = kindById(k.kind);
            const out = outcome.get(k.kind);
            const hasDetail =
              k.sheetErrors.length > 0 ||
              k.rejected.length > 0 ||
              k.samples.length > 0 ||
              k.fieldChanges.length > 0 ||
              k.notes.length > 0 ||
              (out?.failed.length ?? 0) > 0;
            if (!hasDetail) return null;
            return (
              <details
                key={k.kind}
                className={cardClass}
                open={k.totals.reject > 0 || k.sheetErrors.length > 0}
              >
                <summary className="cursor-pointer font-bold">
                  {spec?.sheet ?? k.kind} — التفاصيل
                </summary>
                <div className="mt-4 space-y-4 text-sm">
                  {k.sheetErrors.map((e) => (
                    <p key={e} role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
                      {e}
                    </p>
                  ))}
                  {k.notes.map((n) => (
                    <p key={n} className="text-raed-green/70">
                      {n}
                    </p>
                  ))}
                  {k.fieldChanges.length > 0 ? (
                    <div>
                      <h3 className="font-semibold">كم تعديلًا لكل حقل</h3>
                      <ul className="mt-1 flex flex-wrap gap-2">
                        {k.fieldChanges.map((f) => (
                          <li
                            key={f.column}
                            className="rounded-full bg-raed-sand px-3 py-1 text-xs"
                          >
                            {f.column}: <span className="font-bold tabular-nums">{f.count}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {k.samples.length > 0 ? (
                    <div>
                      <h3 className="font-semibold">أمثلة على التعديل (قبل ← بعد)</h3>
                      <ul className="mt-2 space-y-3">
                        {k.samples.map((s) => (
                          <li key={s.n} className="rounded-xl border border-raed-green/10 p-3">
                            <p className="text-xs text-raed-green/70">
                              سطر {s.n} · {s.label}
                            </p>
                            {s.changes.map((c) => (
                              <div key={c.column} className="mt-2">
                                <p className="text-xs font-semibold">{c.column}</p>
                                <p className="text-raed-green/60 line-through" dir="auto">
                                  {c.before || '—'}
                                </p>
                                <p dir="auto">{c.after || '—'}</p>
                              </div>
                            ))}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {k.rejected.length > 0 ? (
                    <div>
                      <h3 className="font-semibold text-red-700">
                        صفوف مرفوضة ({k.totals.reject})
                      </h3>
                      <div className="mt-2 overflow-x-auto">
                        <table className="w-full min-w-[35rem] text-xs">
                          <tbody>
                            {k.rejected.map((r) => (
                              <tr key={r.n} className="border-t border-raed-green/10 align-top">
                                <td className="py-2 pe-3 font-semibold tabular-nums">سطر {r.n}</td>
                                <td className="py-2 pe-3" dir="auto">
                                  {r.label}
                                </td>
                                <td className="py-2">
                                  {r.errors.map((e) => (
                                    <p key={`${e.column}-${e.message}`}>
                                      <span className="font-semibold">{e.column}:</span> {e.message}
                                    </p>
                                  ))}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {k.rejectedOverflow > 0 ? (
                        <p className="mt-1 text-xs">و{k.rejectedOverflow} صفًا آخر مرفوضًا.</p>
                      ) : null}
                    </div>
                  ) : null}
                  {out && out.failed.length > 0 ? (
                    <div>
                      <h3 className="font-semibold text-red-700">
                        تعذّر تطبيقه ({out.failedTotal})
                      </h3>
                      <ul className="mt-1 space-y-1 text-xs">
                        {out.failed.map((f) => (
                          <li key={`${f.n}-${f.message}`}>
                            سطر {f.n} · <span dir="auto">{f.label}</span> — {f.message}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              </details>
            );
          })}
        </>
      )}
    </div>
  );
}

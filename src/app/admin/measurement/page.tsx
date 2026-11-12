import type { Metadata } from 'next';
import Link from 'next/link';

import {
  addMeasurementItemsAction,
  approveMeasurementGroupAction,
  deleteMeasurementItemAction,
  reviewMeasurementAction,
  saveMeasurementThresholdAction,
  setMeasurementEnabledAction,
  updateMeasurementItemAction,
} from '@/actions/admin/measurement';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { AddItemsForm, EditItemForm, ThresholdForm } from '@/components/admin/MeasurementForms';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getMeasurementAdmin, getReviewQueue } from '@/data/student/measurement';
import { ageBandLabel } from '@/lib/age';
import { hasPermission, requireRole } from '@/lib/auth/session';
import { DOMAIN_LABELS } from '@/lib/labels';
import {
  childAnswersIn,
  FORM_LABELS,
  FORMS,
  LEVEL_LABELS,
  MAX_ITEMS_PER_GROUP,
  MEASUREMENT_BANDS,
  MEASUREMENT_DOMAINS,
  type MeasurementBand,
  type MeasurementDomain,
  type MeasurementForm,
  type MeasurementSource,
  MIN_ITEMS_TO_APPROVE,
  POINT_LABELS,
  SOURCE_LABELS,
  SOURCES,
} from '@/lib/measurement/schemas';

export const metadata: Metadata = { title: 'القياس | إدارة رائد' };

type Props = {
  searchParams: Promise<{ band?: string; domain?: string; source?: string; form?: string }>;
};

const pick = <T extends string>(all: readonly T[], v: string | undefined, fallback: T): T =>
  all.find((x) => x === v) ?? fallback;

export default async function MeasurementAdminPage({ searchParams }: Props) {
  await requireRole(['general_supervisor', 'super_admin']);
  const sp = await searchParams;
  const band: MeasurementBand = pick(MEASUREMENT_BANDS, sp.band, '10-12');
  const domain: MeasurementDomain = pick(MEASUREMENT_DOMAINS, sp.domain, 'psychological');
  const allowedSources = SOURCES.filter((s) => s !== 'child' || childAnswersIn(band));
  const source: MeasurementSource = pick(allowedSources, sp.source, 'trainer');
  const form: MeasurementForm = pick(FORMS, sp.form, 'A');

  const [canContent, canSettings, canQuality] = await Promise.all([
    hasPermission('canManageContent'),
    hasPermission('canManageSettings'),
    hasPermission('canReviewQuality'),
  ]);
  const [data, queue] = await Promise.all([
    getMeasurementAdmin(),
    canQuality ? getReviewQueue() : Promise.resolve([]),
  ]);
  if (!data) return <LoadError what="بيانات القياس" />;

  const href = (next: Partial<{ band: string; domain: string; source: string; form: string }>) => {
    const q = new URLSearchParams({ band, domain, source, form, ...next });
    return `/admin/measurement?${q.toString()}`;
  };

  const count = (d: MeasurementDomain, s: MeasurementSource, f: MeasurementForm) => {
    const rows = data.items.filter(
      (i) => i.ageBand === band && i.domain === d && i.source === s && i.form === f,
    );
    return {
      approved: rows.filter((r) => r.status === 'approved').length,
      draft: rows.filter((r) => r.status === 'draft').length,
    };
  };

  const groupItems = data.items
    .filter(
      (i) => i.ageBand === band && i.domain === domain && i.source === source && i.form === form,
    )
    .sort((a, b) => a.position - b.position);
  const drafts = groupItems.filter((i) => i.status === 'draft');
  const group = { domain, ageBand: band, source, form };
  const thresholdFor = (d: MeasurementDomain) =>
    data.thresholds.find((t) => t.domain === d && t.ageBand === band) ?? null;
  const missingThresholds = MEASUREMENT_DOMAINS.filter((d) => !thresholdFor(d));

  const tab = (active: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm font-semibold ${
      active ? 'bg-raed-green text-white' : 'border border-raed-green/20 hover:bg-raed-sand/50'
    }`;

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-bold">القياس (قبلي · منتصف · بعدي)</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          ثلاثة مستويات لكل محور من ثلاثة مصادر: الطفل (من 10 سنوات) والمدرب وولي الأمر. مؤشر تقدّم
          يراجعه مشرف الجودة، وليس تشخيصًا ولا تصنيفًا للطفل. يظهر لولي الأمر المستوى فقط.
        </p>
      </div>

      <section
        aria-label="الحالة"
        className="space-y-3 rounded-2xl border border-raed-green/10 bg-white p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-bold">
            الحالة:{' '}
            <span className={data.enabled ? 'text-raed-green' : 'text-raed-orange-deep'}>
              {data.enabled ? 'مفتوح للأسر' : 'مغلق'}
            </span>
          </p>
          {canSettings ? (
            <AdminActionForm
              action={setMeasurementEnabledAction}
              hidden={{ enabled: data.enabled ? 'false' : 'true' }}
              label={data.enabled ? 'أغلق القياس' : 'افتح القياس'}
              tone={data.enabled ? 'neutral' : 'primary'}
              {...(data.enabled
                ? {}
                : { confirmMessage: 'فتح القياس لكل الأسر. هل البنود والعتبات جاهزة؟' })}
            />
          ) : (
            <p className="text-sm text-raed-green/70">الفتح والإغلاق من صلاحية الإعدادات.</p>
          )}
        </div>
        <ul className="list-disc space-y-1 ps-5 text-sm text-raed-green/80">
          <li>
            القبلي مفتوح حتى جلستين مكتملتين، والمنتصف من نصف الخطة، والبعدي بعد اكتمالها. القبلي
            والبعدي بالنسخة A والمنتصف بالنسخة B.
          </li>
          <li>
            لا يظهر مستوى حتى تُضبط العتبات للمحور والفئة ويتوفر مصدران على الأقل (وإجابة 70% من
            بنود كل مصدر)، وتُراجَع النتيجة من الجودة.
          </li>
          <li>
            في المجالات الخاصة بالمراهق (سياسة السرية) لا يدخل مصدر الطفل في المستوى الذي يراه ولي
            الأمر.
          </li>
        </ul>
      </section>

      {canQuality ? (
        <section aria-label="مراجعة النتائج" className="space-y-3">
          <h2 className="text-lg font-bold">نتائج بانتظار مراجعة الجودة</h2>
          {!queue || queue.length === 0 ? (
            <EmptyState align="start">لا نتائج بانتظار المراجعة.</EmptyState>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-raed-green/10 bg-white">
              <table className="w-full min-w-[36rem] text-sm">
                <thead className="bg-raed-sand/40">
                  <tr>
                    <th className="px-3 py-2 text-start">الطفل</th>
                    <th className="px-3 py-2 text-start">النقطة</th>
                    <th className="px-3 py-2 text-start">المحاور (الدرجة · المصادر)</th>
                    <th className="px-3 py-2 text-start">القرار</th>
                  </tr>
                </thead>
                <tbody>
                  {queue.map((r) => (
                    <tr
                      key={`${r.enrollmentId}-${r.point}`}
                      className="border-t border-raed-green/10 align-top"
                    >
                      <td className="px-3 py-2 font-semibold">{r.childFirstName || '—'}</td>
                      <td className="px-3 py-2">{POINT_LABELS[r.point]}</td>
                      <td className="px-3 py-2">
                        <ul className="space-y-0.5">
                          {r.domains.map((d) => (
                            <li key={d.domain}>
                              {DOMAIN_LABELS[d.domain]}:{' '}
                              <span className="tabular-nums">{d.score}</span> ·{' '}
                              <span className="tabular-nums">{d.sources}</span> مصادر ·{' '}
                              {d.level ? LEVEL_LABELS[d.level] : 'بلا مستوى (العتبات غير مضبوطة)'}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="px-3 py-2">
                        <AdminActionForm
                          action={reviewMeasurementAction}
                          hidden={{ enrollmentId: r.enrollmentId, point: r.point }}
                          label="اعتمد النتيجة"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      <section aria-label="الفئة العمرية" className="space-y-4">
        <h2 className="text-lg font-bold">البنود والعتبات</h2>
        <nav aria-label="الفئة العمرية" className="flex flex-wrap gap-2">
          {MEASUREMENT_BANDS.map((b) => (
            <Link key={b} href={href({ band: b })} className={tab(b === band)}>
              {ageBandLabel(b)}
            </Link>
          ))}
        </nav>

        <div className="overflow-x-auto rounded-2xl border border-raed-green/10 bg-white">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="bg-raed-sand/40">
              <tr>
                <th className="px-3 py-2 text-start">المحور</th>
                {allowedSources.flatMap((s) =>
                  FORMS.map((f) => (
                    <th key={`${s}-${f}`} className="px-3 py-2 text-start">
                      {SOURCE_LABELS[s]} · {f}
                    </th>
                  )),
                )}
              </tr>
            </thead>
            <tbody>
              {MEASUREMENT_DOMAINS.map((d) => (
                <tr key={d} className="border-t border-raed-green/10">
                  <td className="px-3 py-2 font-semibold">{DOMAIN_LABELS[d]}</td>
                  {allowedSources.flatMap((s) =>
                    FORMS.map((f) => {
                      const c = count(d, s, f);
                      return (
                        <td key={`${d}-${s}-${f}`} className="px-3 py-2 tabular-nums">
                          <Link
                            href={href({ domain: d, source: s, form: f })}
                            className="underline-offset-2 hover:underline"
                          >
                            {c.approved} معتمد{c.draft > 0 ? ` · ${c.draft} مسودة` : ''}
                          </Link>
                        </td>
                      );
                    }),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-3 rounded-2xl border border-raed-green/10 bg-white p-5">
          <h3 className="font-bold">عتبات {ageBandLabel(band)} (درجة المحور من 0 إلى 100)</h3>
          {missingThresholds.length > 0 ? (
            <p className="rounded-xl bg-raed-orange/10 p-3 text-sm font-semibold text-raed-orange-deep">
              لا مستوى يظهر لمحاور بلا عتبات:{' '}
              {missingThresholds.map((d) => DOMAIN_LABELS[d]).join('، ')}.
            </p>
          ) : null}
          {canContent ? (
            <div className="space-y-3">
              {MEASUREMENT_DOMAINS.map((d) => {
                const t = thresholdFor(d);
                return (
                  <ThresholdForm
                    key={`${d}-${band}-${t?.low ?? ''}-${t?.high ?? ''}`}
                    action={saveMeasurementThresholdAction}
                    domain={d}
                    ageBand={band}
                    low={t?.low ?? null}
                    high={t?.high ?? null}
                  />
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-raed-green/70">ضبط العتبات من صلاحية المحتوى.</p>
          )}
        </div>

        <div className="space-y-4 rounded-2xl border border-raed-green/10 bg-white p-5">
          <h3 className="font-bold">
            بنود {DOMAIN_LABELS[domain]} · {SOURCE_LABELS[source]} · {FORM_LABELS[form]} ·{' '}
            {ageBandLabel(band)}
          </h3>
          <nav aria-label="المحور" className="flex flex-wrap gap-2">
            {MEASUREMENT_DOMAINS.map((d) => (
              <Link key={d} href={href({ domain: d })} className={tab(d === domain)}>
                {DOMAIN_LABELS[d]}
              </Link>
            ))}
          </nav>
          <nav aria-label="المصدر والنسخة" className="flex flex-wrap gap-2">
            {allowedSources.map((s) => (
              <Link key={s} href={href({ source: s })} className={tab(s === source)}>
                {SOURCE_LABELS[s]}
              </Link>
            ))}
            {FORMS.map((f) => (
              <Link key={f} href={href({ form: f })} className={tab(f === form)}>
                {FORM_LABELS[f]}
              </Link>
            ))}
          </nav>

          {groupItems.length === 0 ? (
            <EmptyState align="start">لا بنود في هذه المجموعة بعد.</EmptyState>
          ) : (
            <ol className="space-y-2">
              {groupItems.map((i) => (
                <li key={i.id} className="rounded-xl border border-raed-green/10 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="tabular-nums text-raed-green/60">{i.position}.</span>
                    <span className="text-xs font-semibold">
                      {i.status === 'approved' ? 'معتمد' : 'مسودة'}
                      {i.reverse ? ' · عكسي' : ''}
                    </span>
                  </div>
                  {i.status === 'approved' || !canContent ? (
                    <p className="mt-1">{i.body}</p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      <EditItemForm
                        action={updateMeasurementItemAction}
                        itemId={i.id}
                        body={i.body}
                        reverse={i.reverse}
                      />
                      <AdminActionForm
                        action={deleteMeasurementItemAction}
                        hidden={{ itemId: i.id }}
                        label="احذف"
                        tone="neutral"
                        confirmMessage="حذف هذا البند؟"
                      />
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}

          {canContent ? (
            <>
              {drafts.length > 0 ? (
                <AdminActionForm
                  action={approveMeasurementGroupAction}
                  hidden={{ domain, ageBand: band, source, form }}
                  label={`اعتمد المجموعة (${drafts.length} مسودة)`}
                  confirmMessage={`بعد الاعتماد لا يُعدَّل البند ولا يُحذف (لئلا تتغير مقارنة القياسات). الحد الأدنى ${MIN_ITEMS_TO_APPROVE} بنود في المجموعة. متابعة؟`}
                  {...(groupItems.length < MIN_ITEMS_TO_APPROVE
                    ? {
                        disabledReason: `أضف ${MIN_ITEMS_TO_APPROVE - groupItems.length} بندًا على الأقل أولًا`,
                      }
                    : {})}
                />
              ) : null}
              {groupItems.length < MAX_ITEMS_PER_GROUP ? (
                <AddItemsForm
                  key={`${band}-${domain}-${source}-${form}-${groupItems.length}`}
                  action={addMeasurementItemsAction}
                  group={group}
                />
              ) : (
                <p className="text-sm text-raed-green/70">
                  بلغت المجموعة الحد الأقصى ({MAX_ITEMS_PER_GROUP} بندًا).
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-raed-green/70">تحرير البنود من صلاحية المحتوى.</p>
          )}
        </div>
      </section>
    </div>
  );
}

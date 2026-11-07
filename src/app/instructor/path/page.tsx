import type { Metadata } from 'next';
import Link from 'next/link';

import { acceptCharterAction } from '@/actions/instructor';
import { CharterSignForm } from '@/components/trainer/CharterSignForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getMyPipeline } from '@/data/instructor-dashboard';
import { formatCairoDateTime } from '@/lib/format';
import { CHARTER_CLAUSES, CHARTER_VERSION, isCharterCurrent } from '@/lib/instructor/charter';
import {
  PIPELINE_STATUS_LABELS,
  PIPELINE_STEPS,
  pipelineProgress,
} from '@/lib/instructor/pipeline';

export const metadata: Metadata = { title: 'مسار اعتمادي | رائد' };

const TONE = {
  passed: 'bg-raed-green text-white',
  failed: 'bg-red-100 text-red-700',
  pending: 'bg-raed-sand text-raed-green',
} as const;

export default async function InstructorPathPage() {
  const data = await getMyPipeline();
  if (!data) return <LoadError what="مسار اعتمادك" />;

  const progress = pipelineProgress(data.steps);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/instructor"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← جلساتي
        </Link>
        <h1 className="mt-2 text-2xl font-bold">مسار اعتمادي</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          مراحل الاعتماد بالترتيب. تسجّل الإدارة نتيجة كل مرحلة وتصلك إشعارات بها. بعد اكتمال
          المراحل تقرر الإدارة اعتمادك لمجالاتك وفئاتك.
        </p>
      </div>

      <section aria-label="ميثاق السلوك المهني" className="space-y-3 rounded-2xl bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">ميثاق السلوك المهني وحماية الطفل</h2>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              isCharterCurrent(data.charter) ? TONE.passed : TONE.pending
            }`}
          >
            {isCharterCurrent(data.charter) && data.charter.signedAt
              ? `وُقّع في ${formatCairoDateTime(data.charter.signedAt)}`
              : 'لم يُوقَّع بعد'}
          </span>
        </div>
        <ol className="list-decimal space-y-2 ps-5 text-sm">
          {CHARTER_CLAUSES.map((c) => (
            <li key={c.title}>
              <span className="font-semibold">{c.title}: </span>
              {c.text}
            </li>
          ))}
        </ol>
        <p className="text-xs text-raed-green/70">
          نسخة الميثاق {CHARTER_VERSION}. وحدة حماية الطفل تُقدَّم ضمن التدريب المشترك وتسجّل
          الإدارة إتمامها
          {data.charter.moduleCompletedAt
            ? ` (أُتمّت ${formatCairoDateTime(data.charter.moduleCompletedAt)}).`
            : ' (لم تُسجَّل بعد).'}{' '}
          {data.exempt ? '' : 'لا تُجتاز مرحلة «التدريب المشترك» قبل التوقيع وإتمام الوحدة.'}
        </p>
        {isCharterCurrent(data.charter) ? null : <CharterSignForm action={acceptCharterAction} />}
      </section>

      {data.exempt ? (
        <EmptyState align="start">أنت معتمد من قبل ولا تحتاج مراحل المسار.</EmptyState>
      ) : (
        <>
          <p className="text-sm font-semibold">
            اجتزت <span className="tabular-nums">{progress.passed}</span> من{' '}
            <span className="tabular-nums">{progress.total}</span> مراحل
            {progress.complete ? ' · اكتمل المسار وبانتظار قرار الاعتماد' : ''}
          </p>
          <ol className="space-y-3">
            {PIPELINE_STEPS.map((def, idx) => {
              const st = data.steps[idx];
              if (!st) return null;
              return (
                <li key={def.key} className="space-y-1 rounded-xl bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      <span className="tabular-nums">{idx + 1}</span>. {def.label}
                    </p>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${TONE[st.status]}`}>
                      {PIPELINE_STATUS_LABELS[st.status]}
                      {st.score !== null ? ` · ${st.score}` : ''}
                    </span>
                  </div>
                  <p className="text-sm text-raed-green/70">{def.hint}</p>
                  {st.note ? <p className="text-sm">ملاحظة الإدارة: {st.note}</p> : null}
                  {st.recordedAt ? (
                    <p className="text-xs text-raed-green/70">
                      {formatCairoDateTime(st.recordedAt)}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}

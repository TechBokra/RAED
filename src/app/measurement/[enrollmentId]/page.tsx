import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { submitMeasurementAction } from '@/actions/measurement';
import { MeasurementForm } from '@/components/measurement/MeasurementForm';
import { EmptyState } from '@/components/ui/PageStates';
import { getMeasurementView } from '@/data/student/measurement';
import { homePathForRole } from '@/lib/auth/roles';
import { requireUser } from '@/lib/auth/session';
import { isUuid } from '@/lib/ids';
import { DOMAIN_LABELS } from '@/lib/labels';
import {
  LEVEL_LABELS,
  MEASUREMENT_POINTS,
  type MeasurementSource,
  POINT_LABELS,
  SOURCE_LABELS,
} from '@/lib/measurement/schemas';

export const metadata: Metadata = { title: 'القياس | رائد' };

type Props = { params: Promise<{ enrollmentId: string }> };

const INTRO: Record<MeasurementSource, string> = {
  child:
    'هذه أسئلة عن نفسك. لا توجد إجابة صحيحة أو خاطئة، ولا تُحسب لك درجات. اختر ما ينطبق عليك فعلًا. ولي أمرك يرى مستويات عامة فقط، لا إجاباتك.',
  trainer:
    'أسئلة قصيرة عن ملاحظاتك على الطفل خلال الجلسات. اختر ما رأيته فعلًا لا ما تتوقعه. مؤشر تقدّم وليس تشخيصًا.',
  guardian:
    'أسئلة قصيرة عن طفلك في البيت. اختر ما تلاحظه فعلًا. نجمع رأيك مع رأي المدرب لنرى التقدّم، وهو مؤشر وليس تشخيصًا ولا تصنيفًا لطفلك.',
};

export default async function MeasurementPage({ params }: Props) {
  const profile = await requireUser();
  const { enrollmentId } = await params;
  if (!isUuid(enrollmentId)) notFound();
  const view = await getMeasurementView(enrollmentId);
  if (!view) notFound();

  const home = homePathForRole(profile.role);
  const openPoints = MEASUREMENT_POINTS.filter((p) => view.forms[p]?.length);

  return (
    <div className="min-h-screen bg-raed-cream text-raed-green">
      <main className="mx-auto max-w-2xl space-y-8 px-4 py-10">
        <div>
          <Link href={home} className="text-sm underline-offset-2 hover:underline">
            ← رجوع
          </Link>
          <h1 className="mt-3 text-2xl font-bold">
            القياس{view.childName ? ` · ${view.childName}` : ''}
          </h1>
          <p className="mt-1 text-sm text-raed-green/80">
            {SOURCE_LABELS[view.source]}: {INTRO[view.source]}
          </p>
        </div>

        {openPoints.length === 0 ? (
          <EmptyState align="start">
            لا أسئلة مفتوحة الآن. سنخبرك عند فتح النقطة التالية.
          </EmptyState>
        ) : (
          openPoints.map((p) => (
            <section key={p} aria-label={POINT_LABELS[p]} className="space-y-4">
              <h2 className="text-lg font-bold">{POINT_LABELS[p]}</h2>
              <MeasurementForm
                action={submitMeasurementAction}
                enrollmentId={enrollmentId}
                point={p}
                source={view.source}
                items={view.forms[p] ?? []}
              />
            </section>
          ))
        )}

        {view.source === 'guardian' && view.report.length > 0 ? (
          <section aria-label="النتائج" className="space-y-4">
            <h2 className="text-lg font-bold">مستويات طفلك</h2>
            <p className="text-sm text-raed-green/80">
              راجعها مشرف الجودة. هي مؤشر تقدّم عام وليست تشخيصًا، ولا تعرض الدرجات ولا الإجابات.
            </p>
            {view.report.map((r) => (
              <div key={r.point} className="rounded-2xl border border-raed-green/10 bg-white p-4">
                <h3 className="mb-2 font-bold">{POINT_LABELS[r.point]}</h3>
                <ul className="space-y-1 text-sm">
                  {r.domains.map((d) => (
                    <li key={d.domain}>
                      {DOMAIN_LABELS[d.domain]}:{' '}
                      <span className="font-semibold">{LEVEL_LABELS[d.level]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ) : null}
      </main>
    </div>
  );
}

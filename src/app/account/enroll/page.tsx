import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { createEnrollmentAction } from '@/actions/enrollment';
import { EnrollForm } from '@/components/forms/EnrollForm';
import { getAvailableSchemes } from '@/data/commerce/finance';
import { getPublicPlans } from '@/data/commerce/public-plans';
import { hasCurrentConsents } from '@/data/guardian/consents';
import { getEnrollOptions } from '@/data/guardian/enrollment';
import { getRecordingConfig } from '@/data/sessions/recording';
import { isFeatureEnabled } from '@/data/site/feature-flags';
import { isUuid } from '@/lib/ids';
import { planBenefits, planCoverage } from '@/lib/plans/detail';
import { matchEquivalentPlan } from '@/lib/plans/match';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';

export const metadata: Metadata = { title: 'اشتراك جديد | رائد' };

type Props = { searchParams: Promise<{ child?: string; plan?: string }> };

export default async function EnrollPage({ searchParams }: Props) {
  const { child, plan } = await searchParams;
  if (!child || !isUuid(child)) notFound();

  const options = await getEnrollOptions(child);
  if (!options) notFound();
  const [consents, enrollmentOpen, recording] = await Promise.all([
    hasCurrentConsents(),
    isFeatureEnabled('enrollment.open'),
    getRecordingConfig(),
  ]);
  const needsConsent = consents !== true;
  // رابط الباقة من الموقع قد يحمل معرّف باقة فئة أخرى (تُعرض مدموجة): نختار المكافئة لفئة الابن.
  const wantedId = plan && isUuid(plan) ? plan : undefined;
  const wanted = wantedId ? (await getPublicPlans())?.find((p) => p.id === wantedId) : undefined;
  const defaultPlanId = wantedId
    ? (options.plans.find((p) => p.id === wantedId) ?? matchEquivalentPlan(options.plans, wanted))
        ?.id
    : undefined;
  const learning = planBenefits(planCoverage(options.outline, options.outline.length));
  const schemes = enrollmentOpen && options.reason === 'ok' ? await getAvailableSchemes() : [];

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-2 text-2xl font-bold">اشتراك جديد لـ {options.child.fullName}</h1>

      {!enrollmentOpen ? (
        <p role="status" className="rounded-xl bg-white px-4 py-6 text-raed-green/80">
          {FEATURE_CLOSED_MESSAGES['enrollment.open']}
        </p>
      ) : options.reason === 'ok' ? (
        <>
          <p className="mb-8 text-raed-green/70">
            اختر الخطة والموعد المفضل، ثم أكمل الدفع بالتحويل.
          </p>
          {learning.length > 0 ? (
            <details className="mb-6 rounded-2xl border border-raed-green/10 bg-white p-4 text-sm">
              <summary className="cursor-pointer font-bold">
                ماذا سيستفيد {options.child.fullName}؟
              </summary>
              <ul className="mt-3 list-disc space-y-1.5 ps-5 text-raed-green/80">
                {learning.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </details>
          ) : null}
          <p className="mb-4 text-xs text-raed-green/70">
            قبل الدفع، راجع{' '}
            <Link href="/refund" className="font-semibold underline">
              سياسة الاسترداد والإلغاء
            </Link>
            .
          </p>
          <EnrollForm
            action={createEnrollmentAction}
            childId={options.child.id}
            plans={options.plans}
            defaultPlanId={defaultPlanId}
            schemes={schemes}
            needsConsent={needsConsent}
            recordingDays={recording.enabled ? recording.retentionDays : null}
          />
        </>
      ) : (
        <p className="rounded-xl bg-white px-4 py-6 text-raed-green/80">
          {options.reason === 'age'
            ? 'عمر هذا الابن خارج الفئات العمرية المتاحة حاليًا (من 6 إلى 18 سنة).'
            : 'لا توجد خطط متاحة لفئته العمرية حاليًا. سنفتح الاشتراك فور اعتماد المنهج.'}
        </p>
      )}

      <p className="mt-6 text-sm">
        <Link href="/account" className="font-bold text-raed-orange-deep hover:underline">
          رجوع للوحة
        </Link>
      </p>
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { createEnrollmentAction } from '@/actions/enrollment';
import { EnrollForm } from '@/components/forms/EnrollForm';
import { isFeatureEnabled } from '@/data/feature-flags';
import { getAvailableSchemes } from '@/data/finance';
import { hasCurrentConsents } from '@/data/guardian-consents';
import { getEnrollOptions } from '@/data/guardian-enrollment';
import { getRecordingConfig } from '@/data/recording';
import { isUuid } from '@/lib/ids';
import { DOMAIN_LABELS } from '@/lib/labels';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';

export const metadata: Metadata = { title: 'اشتراك جديد | رائد' };

type Props = { searchParams: Promise<{ child?: string }> };

export default async function EnrollPage({ searchParams }: Props) {
  const { child } = await searchParams;
  if (!child || !isUuid(child)) notFound();

  const options = await getEnrollOptions(child);
  if (!options) notFound();
  const needsConsent = (await hasCurrentConsents()) !== true;
  const enrollmentOpen = await isFeatureEnabled('enrollment.open');
  const recording = await getRecordingConfig();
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
          {options.outline.length > 0 ? (
            <details className="mb-8 rounded-2xl border border-raed-green/10 bg-white p-5">
              <summary className="cursor-pointer font-bold">
                ماذا سيتعلم {options.child.fullName}؟
              </summary>
              <ol className="mt-4 space-y-3 text-sm">
                {options.outline.map((s) => (
                  <li key={s.position}>
                    <p className="font-semibold">
                      <span className="tabular-nums">{s.position}</span> · {s.title}
                      <span className="text-raed-green/70">
                        {' '}
                        · {DOMAIN_LABELS[s.domain] ?? s.domain}
                      </span>
                    </p>
                    <p className="text-raed-green/70">{s.mainGoal}</p>
                  </li>
                ))}
              </ol>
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
        <Link href="/account" className="font-bold text-raed-orange hover:underline">
          رجوع للوحة
        </Link>
      </p>
    </div>
  );
}

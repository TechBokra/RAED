import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ProgressView } from '@/components/progress/ProgressView';
import { LoadError } from '@/components/ui/PageStates';
import { getCoachMessages } from '@/data/messages/messages';
import { getFeatureFlags } from '@/data/site/feature-flags';
import { getChildName, getChildProgress } from '@/data/student/child-progress';
import { getChildAge, getTeenPrivacyConfig } from '@/data/student/teen-privacy';
import { formatDayMonth } from '@/lib/format';
import { isUuid } from '@/lib/ids';
import { teenNoticeForGuardian, teenPrivacyApplies } from '@/lib/privacy/teen-policy';

export const metadata: Metadata = { title: 'تقدّم الطفل | رائد' };

export default async function GuardianChildProgressPage({
  params,
}: {
  params: Promise<{ childId: string }>;
}) {
  const { childId } = await params;
  if (!isUuid(childId)) notFound();

  const [name, progress, flags, teenConfig, age] = await Promise.all([
    getChildName(childId),
    getChildProgress(childId),
    getFeatureFlags(),
    getTeenPrivacyConfig(),
    getChildAge(childId),
  ]);
  if (!name) notFound();
  if (!progress) return <LoadError what="تقدّم الطفل" />;

  const coachMessages = flags['messages.coach']
    ? ((await getCoachMessages({ childId, limit: 4 })) ?? [])
    : [];

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/account"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← لوحتي
        </Link>
        <h1 className="mt-2 text-2xl font-bold">تقدّم {name}</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          أرقام حقيقية من جلساته وتحدياته ونقاطه. التفاصيل الأسبوعية في{' '}
          <Link
            href="/account/reports"
            className="font-semibold text-raed-orange-deep hover:underline"
          >
            التقارير الأسبوعية
          </Link>
          .
        </p>
      </div>

      {teenPrivacyApplies(teenConfig, age) ? (
        <p className="rounded-xl bg-white px-4 py-3 text-sm">{teenNoticeForGuardian(teenConfig)}</p>
      ) : null}

      <ProgressView progress={progress} audience="adult" />

      {coachMessages.length > 0 ? (
        <section aria-label="رسائل المدرب" className="space-y-3">
          <h2 className="text-lg font-bold">رسائل مدربه له</h2>
          <ul className="space-y-3">
            {coachMessages.map((m) => (
              <li key={m.id} className="rounded-2xl border border-raed-green/10 bg-white p-4">
                <p className="text-xs text-raed-green/70">أسبوع {formatDayMonth(m.weekStart)}</p>
                <p className="mt-1 whitespace-pre-wrap break-words">{m.body}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

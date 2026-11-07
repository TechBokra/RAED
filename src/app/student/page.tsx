import { BarChart3, MessageCircleHeart, ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { submitChallengeAnswerAction } from '@/actions/student';
import {
  BadgeGallery,
  DailyChallengeCard,
  NextSessionCard,
  PointsSummary,
} from '@/components/dashboard/student';
import { MeasurementCard } from '@/components/measurement/MeasurementCard';
import { LoadError } from '@/components/ui/PageStates';
import { getFeatureFlags } from '@/data/feature-flags';
import { getCoachMessages } from '@/data/messages';
import { getStudentDashboard } from '@/data/student-dashboard';

export const metadata: Metadata = { title: 'لوحتي | رائد' };

const ERRORS: Record<string, string> = {
  choice: 'اختر إجابة أولًا.',
  failed: 'تعذّر إرسال إجابتك. حاول مرة أخرى.',
  service: 'الخدمة غير جاهزة الآن. حاول لاحقًا.',
};

type Props = { searchParams: Promise<{ e?: string }> };

export default async function StudentPage({ searchParams }: Props) {
  const [{ e }, data, flags] = await Promise.all([
    searchParams,
    getStudentDashboard(),
    getFeatureFlags(),
  ]);
  const latestMessage = flags['messages.coach']
    ? ((await getCoachMessages({ limit: 1 }))?.[0] ?? null)
    : null;

  if (!data) {
    return <LoadError what="لوحتك" />;
  }

  const earnedCount = data.badges.filter((b) => b.earned).length;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">أهلًا يا {data.childName.split(' ')[0]}</h1>
      {e && ERRORS[e] ? (
        <p role="alert" className="rounded-xl bg-raed-orange-light px-4 py-3 text-sm">
          {ERRORS[e]}
        </p>
      ) : null}
      {data.enrollmentIds.map((id) => (
        <MeasurementCard key={id} enrollmentId={id} />
      ))}
      <nav aria-label="اختصارات" className="grid gap-3 sm:grid-cols-2">
        {flags['messages.coach'] ? (
          <Link
            href="/student/message"
            className="flex items-center gap-3 rounded-2xl border border-raed-green/10 bg-white p-4 font-bold transition hover:border-raed-orange"
          >
            <MessageCircleHeart className="h-6 w-6 text-raed-orange" aria-hidden="true" />
            رسالتي من المدرب
            {latestMessage && !latestMessage.read ? (
              <span className="rounded-full bg-raed-orange px-2 py-0.5 text-xs text-white">
                جديدة
              </span>
            ) : null}
          </Link>
        ) : null}
        <Link
          href="/student/progress"
          className="flex items-center gap-3 rounded-2xl border border-raed-green/10 bg-white p-4 font-bold transition hover:border-raed-orange"
        >
          <BarChart3 className="h-6 w-6 text-raed-orange" aria-hidden="true" />
          تقدّمي
        </Link>
        <Link
          href="/student/privacy"
          className="flex items-center gap-3 rounded-2xl border border-raed-green/10 bg-white p-4 font-bold transition hover:border-raed-orange"
        >
          <ShieldCheck className="h-6 w-6 text-raed-orange" aria-hidden="true" />
          ما الذي يراه ولي أمري؟
        </Link>
      </nav>
      <PointsSummary points={data.points} badgesCount={earnedCount} />
      <DailyChallengeCard
        {...(data.challenge
          ? {
              assignmentId: data.challenge.assignmentId,
              prompt: data.challenge.prompt,
              options: data.challenge.options,
              answered: data.challenge.answered,
            }
          : {})}
        action={submitChallengeAnswerAction}
      />
      <NextSessionCard
        session={
          data.nextSessionAt && data.nextSessionId
            ? { id: data.nextSessionId, scheduledAt: data.nextSessionAt }
            : null
        }
        {...(data.nextSessionId ? { sessionHref: `/session/${data.nextSessionId}` } : {})}
      />
      <BadgeGallery badges={data.badges} />
    </div>
  );
}

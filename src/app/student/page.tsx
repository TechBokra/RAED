import { MessageCircleHeart } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { completeActivityAction, submitChallengeAnswerAction } from '@/actions/student';
import {
  DailyChallengeCard,
  NextSessionCard,
  PassportCard,
  PointsSummary,
  TodayHero,
  WeeklyPathCard,
} from '@/components/dashboard/student';
import { LoadError } from '@/components/ui/PageStates';
import { getCoachMessages } from '@/data/messages/messages';
import { getFeatureFlags } from '@/data/site/feature-flags';
import { getStudentDashboard } from '@/data/student/student-dashboard';
import { getWeeklyPath } from '@/data/student/weekly-path';
import { DOMAIN_LABELS } from '@/lib/labels';
import { isCelebrating, type TodayState, todaySubtitle } from '@/lib/student/today';
import { studentTone } from '@/lib/student/tone';

export const metadata: Metadata = { title: 'اليوم | رائد' };

const ERRORS: Record<string, string> = {
  choice: 'اختر إجابة أولًا.',
  failed: 'تعذّر إرسال إجابتك. حاول مرة أخرى.',
  service: 'الخدمة غير جاهزة الآن. حاول لاحقًا.',
};

type Props = { searchParams: Promise<{ e?: string }> };

/**
 * شاشة «اليوم»: ما يخص الطفل الآن أولًا (نشاط اليوم)، ثم جلسته القادمة، ثم تقدّمه (الجواز والنقاط).
 * الثيم (kid/teen) يتبع فئته العمرية وتُحدّده الصفحة لا التخطيط، فتبقى بقية صفحات الطالب كما هي.
 */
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

  const weekly = flags['engagement.weekly_path'] ? await getWeeklyPath(data.childId) : null;
  if (flags['engagement.weekly_path'] && !weekly) {
    return <LoadError what="رحلتك" />;
  }

  const earnedCount = data.badges.filter((b) => b.earned).length;
  const tone = studentTone(data.ageBand);

  const today: TodayState = weekly
    ? {
        mode: 'weekly',
        weekDone: weekly.weekDone,
        goal: weekly.config.weeklyGoal,
        hasActivityToday: weekly.today !== null,
      }
    : {
        mode: 'daily',
        challenge: !data.challenge ? 'none' : data.challenge.answered ? 'answered' : 'pending',
      };

  return (
    <div data-theme={tone} className="space-y-6">
      <TodayHero
        firstName={data.childName.split(' ')[0] ?? data.childName}
        tone={tone}
        subtitle={todaySubtitle(today)}
        celebrating={isCelebrating(today)}
      />
      {e && ERRORS[e] ? (
        <p role="alert" className="rounded-xl bg-raed-orange-light px-4 py-3 text-sm">
          {ERRORS[e]}
        </p>
      ) : null}
      {latestMessage && !latestMessage.read ? (
        <Link
          href="/student/message"
          className="flex min-h-(--tap-min) items-center gap-3 rounded-(--card-radius) border border-raed-orange/40 bg-white p-4 font-bold transition hover:border-raed-orange"
        >
          <MessageCircleHeart className="h-6 w-6 text-raed-orange-deep" aria-hidden="true" />
          عندك رسالة جديدة من مدربك
        </Link>
      ) : null}
      {weekly ? (
        <WeeklyPathCard
          today={weekly.today}
          earlier={weekly.earlier}
          weekDone={weekly.weekDone}
          goal={weekly.config.weeklyGoal}
          phrase={weekly.phrase}
          guideName={weekly.config.guideName}
          season={weekly.season}
          answerAction={submitChallengeAnswerAction}
          completeAction={completeActivityAction}
        />
      ) : (
        <DailyChallengeCard
          {...(data.challenge
            ? {
                assignmentId: data.challenge.assignmentId,
                prompt: data.challenge.prompt,
                challengeType: data.challenge.challengeType,
                options: data.challenge.options,
                answered: data.challenge.answered,
              }
            : {})}
          action={submitChallengeAnswerAction}
        />
      )}
      <NextSessionCard
        session={
          data.nextSessionAt && data.nextSessionId
            ? { id: data.nextSessionId, scheduledAt: data.nextSessionAt }
            : null
        }
        {...(data.nextSessionId ? { sessionHref: `/session/${data.nextSessionId}` } : {})}
      />
      {weekly ? (
        <PassportCard
          passport={
            weekly.passport
              ? {
                  stamps: weekly.passport.stamps,
                  planSessions: weekly.passport.plan_sessions,
                  percent: weekly.passport.percent,
                  levelName: weekly.passport.level.name,
                  levelIndex: weekly.passport.level.index,
                  levelCount: weekly.passport.level.of,
                  nextLevelName: weekly.passport.next_level?.name ?? null,
                  nextLevelPercent: weekly.passport.next_level?.min_percent ?? null,
                  byDomain: weekly.passport.by_domain.map((d) => ({
                    label: DOMAIN_LABELS[d.domain] ?? d.domain,
                    stamps: d.stamps,
                  })),
                }
              : null
          }
        />
      ) : null}
      <PointsSummary points={data.points} badgesCount={earnedCount} />
    </div>
  );
}

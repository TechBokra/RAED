import type { Metadata } from 'next';
import { submitChallengeAnswerAction } from '@/actions/student';
import {
  BadgeGallery,
  DailyChallengeCard,
  NextSessionCard,
  PointsSummary,
} from '@/components/dashboard/student';
import { getStudentDashboard } from '@/data/student-dashboard';

export const metadata: Metadata = { title: 'لوحتي | رائد' };

const ERRORS: Record<string, string> = {
  choice: 'اختر إجابة أولًا.',
  failed: 'تعذّر إرسال إجابتك. حاول مرة أخرى.',
  service: 'الخدمة غير جاهزة الآن. حاول لاحقًا.',
};

type Props = { searchParams: Promise<{ e?: string }> };

export default async function StudentPage({ searchParams }: Props) {
  const [{ e }, data] = await Promise.all([searchParams, getStudentDashboard()]);

  if (!data) {
    return (
      <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
        تعذّر تحميل لوحتك الآن. حدّث الصفحة بعد قليل.
      </p>
    );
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

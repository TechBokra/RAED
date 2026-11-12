import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { markThreadReadAction, sendTrainerMessageAction } from '@/actions/messages';
import { MarkReadOnMount } from '@/components/forms/MarkReadOnMount';
import { TrainerMessageForm } from '@/components/forms/TrainerMessageForm';
import { MessageThread } from '@/components/messages/MessageThread';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getThread } from '@/data/messages/messages';
import { getFeatureFlags } from '@/data/site/feature-flags';
import { isUuid } from '@/lib/ids';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';

export const metadata: Metadata = { title: 'محادثة ولي أمر | رائد' };

export default async function InstructorThreadPage({
  params,
}: {
  params: Promise<{ enrollmentId: string }>;
}) {
  const { enrollmentId } = await params;
  if (!isUuid(enrollmentId)) notFound();
  if (!(await getFeatureFlags())['messages.parent_trainer']) {
    return <EmptyState>{FEATURE_CLOSED_MESSAGES['messages.parent_trainer']}</EmptyState>;
  }
  const thread = await getThread(enrollmentId, 'instructor');
  if (!thread) return <LoadError what="المحادثة" />;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/instructor/messages"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← الرسائل
        </Link>
        <h1 className="mt-2 text-2xl font-bold">ولي أمر {thread.childName}</h1>
        <Link
          href={`/instructor/progress/${thread.childId}`}
          className="mt-1 inline-block text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          تقدّم {thread.childName}
        </Link>
      </div>
      <MessageThread messages={thread.messages} viewer="instructor" />
      <MarkReadOnMount action={markThreadReadAction.bind(null, enrollmentId)} />
      {thread.canSend ? (
        <TrainerMessageForm
          action={sendTrainerMessageAction}
          enrollmentId={enrollmentId}
          allowMeetingRequest={false}
        />
      ) : (
        <EmptyState>المراسلة متاحة لاشتراك فعّال فقط.</EmptyState>
      )}
    </div>
  );
}

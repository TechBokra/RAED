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

export const metadata: Metadata = { title: 'محادثة مع المدرب | رائد' };

export default async function GuardianThreadPage({
  params,
}: {
  params: Promise<{ enrollmentId: string }>;
}) {
  const { enrollmentId } = await params;
  if (!isUuid(enrollmentId)) notFound();
  if (!(await getFeatureFlags())['messages.parent_trainer']) {
    return <EmptyState>{FEATURE_CLOSED_MESSAGES['messages.parent_trainer']}</EmptyState>;
  }
  const thread = await getThread(enrollmentId, 'guardian');
  if (!thread) return <LoadError what="المحادثة" />;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/account/messages"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← كل المحادثات
        </Link>
        <h1 className="mt-2 text-2xl font-bold">
          {thread.childName} · {thread.counterpart}
        </h1>
      </div>
      <MessageThread messages={thread.messages} viewer="guardian" />
      <MarkReadOnMount action={markThreadReadAction.bind(null, enrollmentId)} />
      {thread.canSend ? (
        <TrainerMessageForm
          action={sendTrainerMessageAction}
          enrollmentId={enrollmentId}
          allowMeetingRequest
        />
      ) : (
        <EmptyState>المراسلة متاحة لاشتراك فعّال بمدرب مسند فقط.</EmptyState>
      )}
    </div>
  );
}

'use client';

import Link from 'next/link';

import { expressInterestAction } from '@/actions/offerings';
import { OfferingInterestForm } from '@/components/forms/OfferingInterestForm';
import { useOfferingViewer } from '@/lib/offerings/viewer-client';

/**
 * ذيل بطاقة الورشة. يُرسَم للزائر المجهول (الغالبية) من الصفحة الساكنة مباشرة،
 * ولا يتغير إلا إن كان للمشاهد جلسة، فتبقى الصفحة نفسها قابلة للتخزين المؤقت.
 */
export function OfferingInterestSlot({ offeringId }: { offeringId: string }) {
  const viewer = useOfferingViewer();

  if (viewer.kind === 'guardian') {
    return (
      <OfferingInterestForm
        action={expressInterestAction}
        offeringId={offeringId}
        kids={viewer.children}
      />
    );
  }
  if (viewer.kind === 'other' || viewer.kind === 'student') {
    return <p className="text-sm text-raed-green/70">تسجيل الاهتمام متاح لأولياء الأمور.</p>;
  }
  return (
    <p className="text-sm">
      <Link
        href={`/login?next=${encodeURIComponent('/workshops')}`}
        className="font-bold text-raed-orange-deep hover:underline"
      >
        سجّل الدخول
      </Link>{' '}
      كولي أمر لتسجيل اهتمامك، أو{' '}
      <Link href="/signup" className="font-bold text-raed-orange-deep hover:underline">
        أنشئ حسابًا
      </Link>
      .
    </p>
  );
}

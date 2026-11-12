import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { requestIntroAction, submitIntakeAction } from '@/actions/intake';
import { IntakeForm } from '@/components/forms/IntakeForm';
import { IntroRequestForm } from '@/components/forms/IntroRequestForm';
import { LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getChildIntake } from '@/data/guardian-intake';
import { formatCairoDateTime } from '@/lib/format';
import { isUuid } from '@/lib/ids';
import { INTRO_STATUS_LABELS } from '@/lib/intake/schemas';

export const metadata: Metadata = { title: 'تعريفنا بابنك | رائد' };

export default async function ChildIntakePage({
  params,
}: {
  params: Promise<{ childId: string }>;
}) {
  const { childId } = await params;
  if (!isUuid(childId)) notFound();
  const data = await getChildIntake(childId);
  if (!data) return <LoadError what="بيانات الاستبيان" />;

  const { child, assessment, intro } = data;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">تعريفنا بـ {child.fullName}</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          خطوتان مجانيتان قبل البدء: استبيان قصير عن ابنك، ثم جلسة تعريفية مع مدرب. إجاباتك يراها
          المدرب والإدارة فقط، وتساعدنا في اقتراح نقطة البداية؛ لا تحدّد المسار تلقائيًا.
        </p>
      </div>

      <section aria-label="الجلسة التعريفية" className={`${cardClass} space-y-3`}>
        <h2 className="text-lg font-bold">الجلسة التعريفية المجانية</h2>
        {intro && intro.status === 'completed' ? (
          <p className="text-sm">أُجريت الجلسة التعريفية. يمكنك الآن اختيار الباقة المناسبة.</p>
        ) : null}
        {intro && intro.status === 'new' ? (
          <p className="text-sm">وصل طلبك وهو {INTRO_STATUS_LABELS.new}. سنبلغك بالموعد والمدرب.</p>
        ) : null}
        {intro && intro.status === 'scheduled' && intro.scheduledAt ? (
          <div className="space-y-1 text-sm">
            <p>
              الموعد: <span className="font-bold">{formatCairoDateTime(intro.scheduledAt)}</span>
              {intro.instructorName ? ` مع ${intro.instructorName}` : ''}
            </p>
            {intro.meetingUrl ? (
              <p>
                <a
                  href={intro.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-raed-orange-deep hover:underline"
                >
                  رابط الجلسة
                </a>
              </p>
            ) : (
              <p className="text-raed-green/70">سيصلك رابط الجلسة قبل موعدها.</p>
            )}
          </div>
        ) : null}
        {!intro || intro.status === 'cancelled' ? (
          <IntroRequestForm action={requestIntroAction} childId={child.id} />
        ) : null}
      </section>

      <section aria-label="استبيان ولي الأمر" className="space-y-4">
        <h2 className="text-lg font-bold">
          استبيان ولي الأمر{' '}
          {assessment ? (
            <span className="text-sm font-normal text-raed-green/70">(أُرسل، ويمكنك تحديثه)</span>
          ) : null}
        </h2>
        <p className="text-sm text-raed-green/70">
          كيف تلاحظ ابنك في البيت؟ اختر الأقرب لما تراه عادةً (حوالي 5 دقائق).
        </p>
        <IntakeForm action={submitIntakeAction} childId={child.id} initial={assessment} />
      </section>
    </div>
  );
}

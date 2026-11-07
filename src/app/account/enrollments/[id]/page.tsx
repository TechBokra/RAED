import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { submitReceiptAction } from '@/actions/enrollment';
import { ReceiptForm } from '@/components/forms/ReceiptForm';
import { TrainerProfileCard } from '@/components/trainer/TrainerProfileCard';
import { cardClass } from '@/components/ui/styles';
import { getEnrollmentTrainer, getEnrollmentView } from '@/data/guardian-enrollment';
import { formatEgp } from '@/lib/format';
import { isUuid } from '@/lib/ids';
import { ENROLLMENT_STATUS_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'الاشتراك والدفع | رائد' };

type Props = { params: Promise<{ id: string }> };

export default async function EnrollmentPage({ params }: Props) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const e = await getEnrollmentView(id);
  if (!e) notFound();
  const trainer = e.status === 'active' ? await getEnrollmentTrainer(id) : null;

  const hasInstructions = Boolean(e.instructions.instapay || e.instructions.vodafoneCash);

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <header>
        <h1 className="text-2xl font-bold">
          {e.childName} · {e.planName}
        </h1>
        <p className="mt-1 text-sm text-raed-green/70">
          <span className="tabular-nums">{e.sessionsCount}</span> جلسة ·{' '}
          {ENROLLMENT_STATUS_LABELS[e.status] ?? e.status}
        </p>
      </header>

      {e.status === 'pending_payment' ? (
        <>
          <section className={`space-y-3 ${cardClass}`}>
            <h2 className="font-bold">بيانات التحويل</h2>
            {e.discountAmount > 0 ? (
              <p className="text-sm text-raed-green/80">
                سعر الخطة <span className="tabular-nums">{formatEgp(e.priceTotal)}</span> − خصم{' '}
                <span className="tabular-nums">{formatEgp(e.discountAmount)}</span>
              </p>
            ) : null}
            <p>
              المبلغ المطلوب: <span className="font-bold tabular-nums">{formatEgp(e.amount)}</span>
            </p>
            <p>
              الرقم المرجعي (اكتبه في ملاحظة التحويل):{' '}
              <span className="font-bold tabular-nums" dir="ltr">
                {e.reference}
              </span>
            </p>
            {hasInstructions ? (
              <ul className="space-y-1 text-sm">
                {e.instructions.instapay ? (
                  <li>
                    إنستاباي: <span dir="ltr">{e.instructions.instapay}</span>
                  </li>
                ) : null}
                {e.instructions.vodafoneCash ? (
                  <li>
                    فودافون كاش: <span dir="ltr">{e.instructions.vodafoneCash}</span>
                  </li>
                ) : null}
              </ul>
            ) : (
              <p role="status" className="rounded-xl bg-raed-orange-light px-4 py-3 text-sm">
                لم تُضبط بيانات التحويل بعد. تواصل مع الدعم قبل التحويل.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-raed-green/10 bg-white p-6">
            <h2 className="mb-4 font-bold">أرسل إيصال التحويل</h2>
            <ReceiptForm action={submitReceiptAction} enrollmentId={e.id} />
          </section>
        </>
      ) : null}

      {e.status === 'awaiting_verification' ? (
        <p role="status" className="rounded-2xl bg-white px-6 py-5">
          وصلنا إيصالك وهو قيد المراجعة. سنُعلمك فور تأكيد الاشتراك.
        </p>
      ) : null}

      {e.status === 'active' ? (
        <p role="status" className="rounded-2xl bg-white px-6 py-5">
          اشتراكك نشط. تجد مواعيد جلساتك في لوحتك.
        </p>
      ) : null}

      {trainer ? (
        <section aria-label="مدرب طفلك" className={`space-y-3 ${cardClass}`}>
          <h2 className="font-bold">مدرب {e.childName}</h2>
          <TrainerProfileCard trainer={trainer} />
        </section>
      ) : null}

      <p className="text-sm">
        <Link href="/account" className="font-bold text-raed-orange hover:underline">
          رجوع للوحة
        </Link>
      </p>
    </div>
  );
}

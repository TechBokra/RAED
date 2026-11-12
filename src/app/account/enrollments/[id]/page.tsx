import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import {
  setRecordingConsentAction,
  startGatewayPaymentAction,
  submitInstallmentReceiptAction,
  submitReceiptAction,
} from '@/actions/enrollment';
import { GatewayPayButton } from '@/components/forms/GatewayPayButton';
import { ReceiptForm } from '@/components/forms/ReceiptForm';
import { RecordingConsentCard } from '@/components/forms/RecordingConsentCard';
import { TrainerProfileCard } from '@/components/trainer/TrainerProfileCard';
import { cardClass } from '@/components/ui/styles';
import { getEnrollmentInstallments, getGatewayAvailability } from '@/data/commerce/finance';
import { getEnrollmentTrainer, getEnrollmentView } from '@/data/guardian/enrollment';
import { getRecordingConfig } from '@/data/sessions/recording';
import { cairoToday } from '@/lib/cairo-time';
import { INSTALLMENT_STATUS_LABELS, isOverdue } from '@/lib/finance/model';
import { formatCairoDate, formatEgp } from '@/lib/format';
import { isUuid } from '@/lib/ids';
import { ENROLLMENT_STATUS_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'الاشتراك والدفع | رائد' };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paid?: string }>;
};

export default async function EnrollmentPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { paid } = await searchParams;
  if (!isUuid(id)) notFound();
  const e = await getEnrollmentView(id);
  if (!e) notFound();
  const [trainer, installments, gateway, recording] = await Promise.all([
    e.status === 'active' ? getEnrollmentTrainer(id) : null,
    getEnrollmentInstallments(id),
    getGatewayAvailability(),
    getRecordingConfig(),
  ]);
  const multi = (installments?.length ?? 0) > 1;
  const first = installments?.find((i) => i.seq === 1);
  const payNow = multi && first ? first.amount : e.amount;
  const today = cairoToday();
  const settling = paid === '1' && (installments ?? []).some((i) => i.status === 'pending');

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
              {multi ? 'القسط الأول المطلوب الآن' : 'المبلغ المطلوب'}:{' '}
              <span className="font-bold tabular-nums">{formatEgp(payNow)}</span>
              {multi ? (
                <span className="text-sm text-raed-green/70">
                  {' '}
                  من إجمالي <span className="tabular-nums">{formatEgp(e.amount)}</span>
                </span>
              ) : null}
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
          {gateway.available && first ? (
            <section className={`space-y-3 ${cardClass}`}>
              <h2 className="font-bold">أو ادفع إلكترونيًا</h2>
              <GatewayPayButton action={startGatewayPaymentAction} installmentId={first.id} />
            </section>
          ) : null}
        </>
      ) : null}

      {settling ? (
        <p role="status" className="rounded-2xl bg-white px-6 py-5">
          نؤكد دفعتك الآن، وقد يستغرق ذلك دقائق. سنُعلمك فور التأكيد، ولا حاجة لدفعها مرة ثانية.
        </p>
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

      {recording.enabled && e.status !== 'cancelled' ? (
        <RecordingConsentCard
          action={setRecordingConsentAction}
          enrollmentId={e.id}
          retentionDays={recording.retentionDays}
          consented={Boolean(e.recordingConsentAt)}
        />
      ) : null}

      {multi && installments ? (
        <section aria-label="الأقساط" className={`space-y-4 ${cardClass}`}>
          <h2 className="font-bold">أقساط الاشتراك</h2>
          <ul className="space-y-4">
            {installments.map((i) => {
              const late = isOverdue(i.status, i.dueOn, today);
              const canPayLater =
                i.seq > 1 &&
                i.status === 'pending' &&
                (e.status === 'active' || e.status === 'paused');
              return (
                <li
                  key={i.id}
                  className="space-y-3 border-b border-raed-green/10 pb-4 last:border-0"
                >
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold">
                      القسط <span className="tabular-nums">{i.seq}</span> ·{' '}
                      <span className="tabular-nums">{formatEgp(i.amount)}</span>
                    </span>
                    <span
                      className={`text-sm ${late ? 'font-bold text-red-700' : 'text-raed-green/70'}`}
                    >
                      {late ? 'متأخر · ' : ''}
                      {INSTALLMENT_STATUS_LABELS[i.status]}
                    </span>
                  </p>
                  <p className="text-sm text-raed-green/70">
                    {i.status === 'paid' && i.paidAt
                      ? `دُفع ${formatCairoDate(i.paidAt)}`
                      : `موعد الاستحقاق ${formatCairoDate(i.dueOn)}`}
                  </p>
                  {canPayLater ? (
                    <details className="rounded-xl bg-raed-sand/40 p-4">
                      <summary className="cursor-pointer text-sm font-bold">ادفع هذا القسط</summary>
                      <div className="mt-4 space-y-4">
                        {hasInstructions ? (
                          <p className="text-sm text-raed-green/80">
                            حوّل{' '}
                            <span className="font-bold tabular-nums">{formatEgp(i.amount)}</span>{' '}
                            واكتب الرقم المرجعي{' '}
                            <span className="font-bold tabular-nums" dir="ltr">
                              {e.reference}
                            </span>{' '}
                            في ملاحظة التحويل، ثم ارفع الإيصال.
                          </p>
                        ) : null}
                        <ReceiptForm action={submitInstallmentReceiptAction} installmentId={i.id} />
                        {gateway.available ? (
                          <GatewayPayButton
                            action={startGatewayPaymentAction}
                            installmentId={i.id}
                          />
                        ) : null}
                      </div>
                    </details>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {trainer ? (
        <section aria-label="مدرب طفلك" className={`space-y-3 ${cardClass}`}>
          <h2 className="font-bold">مدرب {e.childName}</h2>
          <TrainerProfileCard trainer={trainer} />
        </section>
      ) : null}

      <p className="text-sm">
        <Link href="/account" className="font-bold text-raed-orange-deep hover:underline">
          رجوع للوحة
        </Link>
      </p>
    </div>
  );
}

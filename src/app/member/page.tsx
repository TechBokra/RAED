import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { createLinkCodeAction, startIndependentAction } from '@/actions/member';
import { LoadError } from '@/components/ui/PageStates';
import { primaryButton, secondaryButton } from '@/components/ui/styles';
import { getMemberLinkState } from '@/data/student/member';
import { formatDayMonth } from '@/lib/format';
import { formatLinkCode } from '@/lib/members/link-code';

export const metadata: Metadata = { title: 'حسابي | رائد' };

const ERRORS: Record<string, string> = {
  failed: 'تعذّر إنشاء الكود. حاول مرة أخرى.',
  service: 'الخدمة غير جاهزة الآن. حاول لاحقًا.',
};

type Props = { searchParams: Promise<{ e?: string }> };

export default async function MemberPage({ searchParams }: Props) {
  const [{ e }, state] = await Promise.all([searchParams, getMemberLinkState()]);
  if (!state) return <LoadError what="حسابك" />;
  if (state.linked) redirect(state.selfManaged ? '/account' : '/student');

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">أهلًا بك في رائد</h1>
      <p className="leading-8 text-raed-green/85">
        حسابك جاهز. لتبدأ التدريب نحتاج أن يرتبط حسابك بولي أمرك: هو من يشترك ويدفع ويتابع تقدّمك
        وتقاريرك الأسبوعية، وأنت تتدرّب وتحلّ تحدياتك وتقرأ رسائل مدربك.
      </p>
      {e && ERRORS[e] ? (
        <p role="alert" className="rounded-xl bg-raed-orange-light px-4 py-3 text-sm">
          {ERRORS[e]}
        </p>
      ) : null}

      <section className="space-y-4 rounded-2xl border border-raed-green/10 bg-white p-5">
        <h2 className="text-lg font-bold">كود الربط بولي أمرك</h2>
        {state.code ? (
          <>
            <p
              dir="ltr"
              className="rounded-xl bg-raed-sand/60 py-4 text-center font-mono text-3xl font-bold tracking-[0.3em]"
            >
              {formatLinkCode(state.code.value)}
            </p>
            <p className="text-sm leading-7 text-raed-green/80">
              أعطِ هذا الكود لولي أمرك ليكتبه في حسابه (صفحة «ربط حساب ابن»). صالح حتى{' '}
              {formatDayMonth(state.code.expiresAt)}، ويُستعمل مرة واحدة. لا تشاركه مع غير ولي أمرك.
            </p>
          </>
        ) : (
          <p className="text-sm leading-7 text-raed-green/80">
            اضغط الزر لتحصل على كود تعطيه لولي أمرك. إن لم يكن لديه حساب في رائد فليسجّل أولًا كولي
            أمر.
          </p>
        )}
        <form action={createLinkCodeAction}>
          <button type="submit" className={primaryButton}>
            {state.code ? 'كود جديد (يُبطل السابق)' : 'احصل على كود الربط'}
          </button>
        </form>
      </section>

      {state.adult ? (
        <section className="space-y-3 rounded-2xl border border-raed-green/10 bg-white p-5">
          <h2 className="text-lg font-bold">أو ابدأ بحسابك المستقل</h2>
          <p className="text-sm leading-7 text-raed-green/80">
            بلغتَ 18 سنة، فيمكنك أن تشترك وتدفع وتتابع تقدّمك وتقاريرك بنفسك دون ولي أمر. لا يمكن
            الجمع بين الاثنين: اختيارك هذا يجعل حسابك مستقلًا.
          </p>
          <form action={startIndependentAction}>
            <button type="submit" className={secondaryButton}>
              ابدأ بحساب مستقل
            </button>
          </form>
        </section>
      ) : null}

      <p className="text-sm leading-7 text-raed-green/70">
        حفاظًا على سلامتك: التواصل مع المدرب يكون داخل المنصة فقط، ولا نشارك أرقام الهواتف أو حسابات
        التواصل الخارجية.
      </p>
    </div>
  );
}

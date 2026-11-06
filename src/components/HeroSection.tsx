import { ArrowLeft, Award, Compass, Sparkles, Target, Users } from 'lucide-react';
import Link from 'next/link';

import { SlotImage } from '@/components/site/SlotImage';

const HIGHLIGHTS = [
  {
    icon: Target,
    title: '٥ محاور تكاملية',
    text: 'نفسي واجتماعي وديني وصحي وشخصي',
    tone: 'bg-raed-green/10 text-raed-green',
  },
  {
    icon: Users,
    title: 'جلسة فردية أسبوعية',
    text: 'مع مدرب معتمد، وتحدٍّ يومي داخل المنصة',
    tone: 'bg-raed-orange/15 text-raed-orange',
  },
  {
    icon: Award,
    title: 'منهج منظم يُكيَّف لطفلك',
    text: 'يراعي نقاط قوة الطفل واهتماماته',
    tone: 'bg-raed-green/10 text-raed-green',
  },
] as const;

/** واجهة الرئيسية: رسالة واحدة، دعوتان للإجراء، ثلاث ركائز. التفاصيل في صفحاتها. */
export function HeroSection() {
  return (
    <section className="relative overflow-hidden pt-12 pb-14 sm:pt-20 sm:pb-20">
      <div className="pointer-events-none absolute top-1/4 right-5 -z-10 h-72 w-72 rounded-full bg-raed-orange/10 blur-3xl" />
      <div className="pointer-events-none absolute bottom-10 left-5 -z-10 h-80 w-80 rounded-full bg-raed-green/10 blur-3xl" />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
          <div className="text-center lg:text-start">
            <div className="inline-flex items-center gap-2 rounded-full border border-raed-green/15 bg-white px-4 py-1.5 shadow-xs">
              <Sparkles className="h-4 w-4 text-raed-orange" />
              <span className="text-xs font-semibold sm:text-sm">
                تدريب شخصي للأطفال والمراهقين من ٦ إلى ١٨ سنة
              </span>
            </div>

            <h1 className="mt-6 text-3xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              بناء جيل <span className="text-raed-orange">واعٍ، قوي، ومُلهم</span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base lg:mx-0 leading-relaxed text-raed-green/80 sm:text-lg">
              جلسة فردية كل أسبوع مع مدرب معتمد، وتحدٍّ يومي ممتع داخل المنصة، وتقارير تطمئن ولي
              الأمر على تقدّم طفله.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-raed-orange px-7 py-3.5 text-sm font-bold text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-raed-orange-hover hover:shadow-lg"
              >
                <span>ابدأ الآن</span>
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center justify-center rounded-xl border-2 border-raed-green/20 bg-white px-7 py-3.5 text-sm font-bold transition-all hover:border-raed-green/40 hover:bg-raed-green/5"
              >
                الباقات والأسعار
              </Link>
            </div>
            <p className="mt-4 text-xs text-raed-green/65">
              <Link
                href="/how-it-works"
                className="inline-block py-2 font-semibold underline-offset-2 hover:underline"
              >
                كيف تعمل الجلسات؟
              </Link>
            </p>
          </div>
          <SlotImage
            slot="homeHero"
            fallback={<Compass aria-hidden="true" />}
            priority
            className="mx-auto w-full max-w-xl"
          />
        </div>

        <ul className="mt-12 grid grid-cols-1 gap-4 border-t border-raed-green/10 pt-10 text-right sm:grid-cols-3">
          {HIGHLIGHTS.map(({ icon: Icon, title, text, tone }) => (
            <li
              key={title}
              className="flex items-center gap-3 rounded-2xl border border-raed-green/10 bg-white/70 p-5 shadow-xs"
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold">{title}</h2>
                <p className="text-xs text-raed-green/70">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

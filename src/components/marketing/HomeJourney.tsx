import { ArrowLeft, Route } from 'lucide-react';
import Link from 'next/link';

import { SlotImage } from '@/components/site/SlotImage';

const STEPS = [
  { title: 'التقييم والاستكشاف', text: 'نتعرّف على طفلك من ثلاث زوايا قبل البداية.' },
  { title: 'مسار منظم يُكيَّف لطفلك', text: 'منهج لفئته العمرية يراعي طبيعته ونقاط قوته.' },
  { title: 'جلسة أسبوعية وتحدٍّ يومي', text: 'جلسة فيديو ٤٠ دقيقة مع مدرب، وتطبيق يومي قصير.' },
  { title: 'متابعة وتقارير', text: 'تقارير تُطلعك على التقدم وتوصيات للبيت.' },
] as const;

export function HomeJourney() {
  return (
    <section className="border-y border-raed-green/10 bg-white/60 py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-extrabold sm:text-3xl">رحلة طفلك في أربع خطوات</h2>
        <div className="mt-10 grid items-center gap-8 lg:grid-cols-[1fr_22rem]">
          <ol className="grid gap-5 sm:grid-cols-2">
            {STEPS.map((step, i) => (
              <li key={step.title} className="rounded-2xl border border-raed-green/10 bg-white p-5">
                <span className="text-sm font-bold tabular-nums text-raed-orange-deep">
                  {new Intl.NumberFormat('ar-EG').format(i + 1)}
                </span>
                <h3 className="mt-1 text-base font-bold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-raed-green/75">{step.text}</p>
              </li>
            ))}
          </ol>
          <SlotImage
            slot="homeJourney"
            fallback={<Route aria-hidden="true" />}
            className="mx-auto w-full max-w-md"
          />
        </div>
        <div className="mt-8 text-center">
          <Link
            href="/how-it-works"
            className="inline-flex items-center gap-2 py-2 text-sm font-bold text-raed-orange-deep hover:underline"
          >
            <span>التفاصيل الكاملة للرحلة</span>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

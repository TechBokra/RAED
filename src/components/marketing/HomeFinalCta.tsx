import { Rocket } from 'lucide-react';
import Link from 'next/link';

import { SlotImage } from '@/components/site/SlotImage';

export function HomeFinalCta() {
  return (
    <section className="py-14 sm:py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:gap-12 lg:px-8">
        <div className="text-center lg:text-start">
          <h2 className="text-2xl font-extrabold sm:text-3xl">جاهز لتبدأ رحلة طفلك؟</h2>
          <p className="mt-3 text-sm text-raed-green/75">
            أنشئ حساب ولي الأمر، وأضف ملف طفلك، وتعرّف على المسار المناسب لعمره.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3 lg:justify-start">
            <Link
              href="/signup"
              className="rounded-xl bg-raed-orange px-7 py-3 text-sm font-bold text-white transition hover:bg-raed-orange-hover"
            >
              إنشاء حساب ولي أمر
            </Link>
            <Link
              href="/faq"
              className="rounded-xl border border-raed-green/30 px-7 py-3 text-sm font-semibold transition hover:bg-raed-sand/50"
            >
              الأسئلة الشائعة
            </Link>
          </div>
        </div>
        <SlotImage
          slot="homeCta"
          fallback={<Rocket aria-hidden="true" />}
          className="mx-auto w-full max-w-xl"
        />
      </div>
    </section>
  );
}

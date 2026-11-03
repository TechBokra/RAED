import Link from 'next/link';

export function HomeFinalCta() {
  return (
    <section className="py-14 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
        <h2 className="text-2xl font-extrabold sm:text-3xl">جاهز لتبدأ رحلة طفلك؟</h2>
        <p className="mt-3 text-sm text-raed-green/75">
          أنشئ حساب ولي الأمر، وأضف ملف طفلك، وتعرّف على المسار المناسب لعمره.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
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
    </section>
  );
}

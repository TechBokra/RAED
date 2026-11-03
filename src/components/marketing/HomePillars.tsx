import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

// ملخص أسماء المحاور للرئيسية. التفاصيل الكاملة في PillarsSection (/pillars).
const PILLARS = [
  { name: 'المحور النفسي', text: 'الوعي الذاتي والمشاعر والمرونة' },
  { name: 'المحور الاجتماعي', text: 'التواصل والقيادة وحل النزاعات' },
  { name: 'المحور الديني والقيمي', text: 'الأخلاق والهوية والأمانة' },
  { name: 'المحور الصحي', text: 'العادات البدنية والذهنية والنشاط' },
  { name: 'المحور الشخصي', text: 'التفكير النقدي وإدارة الوقت' },
] as const;

export function HomePillars() {
  return (
    <section className="py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-extrabold sm:text-3xl">
          خمسة محاور لشخصية متوازنة
        </h2>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {PILLARS.map((p) => (
            <li key={p.name} className="rounded-2xl border border-raed-green/10 bg-white p-5">
              <h3 className="text-base font-bold">{p.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-raed-green/75">{p.text}</p>
            </li>
          ))}
        </ul>
        <div className="mt-8 text-center">
          <Link
            href="/pillars"
            className="inline-flex items-center gap-2 py-2 text-sm font-bold text-raed-orange hover:underline"
          >
            <span>استكشف المحاور بالتفصيل</span>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

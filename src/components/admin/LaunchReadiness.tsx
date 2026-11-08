import Link from 'next/link';

import { cardClass } from '@/components/ui/styles';
import type { Readiness, ReadinessLevel } from '@/lib/engagement/readiness';

const MARK: Record<ReadinessLevel, { icon: string; label: string; tone: string }> = {
  ok: { icon: '✓', label: 'جاهز', tone: 'text-raed-green' },
  warn: { icon: '!', label: 'يحتاج إجراءً', tone: 'text-raed-orange-deep' },
  info: { icon: 'i', label: 'للمراجعة', tone: 'text-raed-green/70' },
};

/** قائمة موانع إطلاق رحلة الأسبوع للأسر. عرض صرف. */
export function LaunchReadiness({ readiness, open }: { readiness: Readiness; open: boolean }) {
  return (
    <section className={cardClass} aria-labelledby="launch-readiness-heading">
      <h2 id="launch-readiness-heading" className="text-lg font-bold">
        جاهزية الإطلاق للأسر
      </h2>
      <p className="mt-1 text-sm text-raed-green/70">
        {readiness.blockers === 0
          ? 'لا موانع مسجّلة. راجع البنود ثم افتح المسار من إعدادات الموقع.'
          : `${readiness.blockers} بند يحتاج إجراءً قبل فتح المسار للأسر.`}{' '}
        {open && readiness.blockers > 0 ? (
          <strong className="text-raed-orange-deep">
            المسار مفتوح الآن رغم وجود بنود معلّقة، وهذا مقبول للتجربة الداخلية فقط.
          </strong>
        ) : null}
      </p>
      <ul className="mt-4 space-y-3">
        {readiness.items.map((i) => {
          const m = MARK[i.level];
          return (
            <li key={i.id} className="flex gap-3">
              <span
                aria-hidden="true"
                className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current text-xs font-bold ${m.tone}`}
              >
                {m.icon}
              </span>
              <div>
                <p className="text-sm font-bold text-raed-green">
                  {i.title} <span className={`text-xs font-semibold ${m.tone}`}>({m.label})</span>
                </p>
                <p className="text-sm leading-relaxed text-raed-green/80">{i.detail}</p>
                {i.href ? (
                  <Link href={i.href} className="text-sm font-semibold text-raed-orange-deep">
                    فتح الصفحة ←
                  </Link>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

import Link from 'next/link';

import { Card } from '@/components/ui/Card';
import type { DigestItem } from '@/lib/guardian-digest';

export interface WeekDigestCardProps {
  items: readonly DigestItem[];
}

/** «نشرة الأسبوع»: أهم ما يخصّ ولي الأمر الآن في بطاقة واحدة. لا شيء يُرسم حين لا بيانات. */
export function WeekDigestCard({ items }: WeekDigestCardProps) {
  if (items.length === 0) return null;
  return (
    <Card tone="warm" labelledBy="week-digest-title">
      <h2 id="week-digest-title" className="text-lg font-bold">
        نشرة هذا الأسبوع
      </h2>
      <dl className="mt-4 space-y-3">
        {items.map((item, i) => (
          <div
            key={`${item.key}-${i}`}
            className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-4"
          >
            <dt className="shrink-0 text-sm font-semibold text-raed-green/70 sm:w-40">
              {item.label}
            </dt>
            <dd className="text-sm leading-7">
              {item.href ? (
                <Link href={item.href} className="font-bold text-raed-green underline">
                  {item.text}
                </Link>
              ) : (
                item.text
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

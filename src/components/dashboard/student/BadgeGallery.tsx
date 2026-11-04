import { Award, Lock } from 'lucide-react';

import type { BadgeItem } from './types';

export interface BadgeGalleryProps {
  badges?: BadgeItem[] | null;
}

function formatCairoDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return isoString;
    }
    return new Intl.DateTimeFormat('ar-EG', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return isoString;
  }
}

export function BadgeGallery({ badges }: BadgeGalleryProps) {
  if (!badges || badges.length === 0) {
    return (
      <section
        aria-labelledby="badge-gallery-heading"
        className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-xs md:p-8"
      >
        <div className="flex flex-col items-center justify-center text-center py-6">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-raed-sand/50 text-raed-green/70">
            <Award className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 id="badge-gallery-heading" className="text-lg font-bold text-raed-green">
            لوحة الشارات
          </h2>
          <p className="mt-2 text-sm text-raed-green/70">لا شارات بعد</p>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="badge-gallery-heading"
      className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-xs md:p-8"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-raed-green/10 pb-4">
        <div>
          <h2 id="badge-gallery-heading" className="text-lg font-bold text-raed-green">
            لوحة الشارات والأوسمة
          </h2>
          <p className="mt-1 text-xs text-raed-green/70">
            أوسمة تُمنح تقديراً لالتزامك وتطور مهاراتك خطوة بخطوة
          </p>
        </div>
        <div className="text-xs text-raed-green/70">
          <span>أوسمة الإنجاز</span>
          <span className="mx-1.5 text-raed-green/40" aria-hidden="true">
            ·
          </span>
          <span>تنمية مستمرة</span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {badges.map((badge) => {
          const isEarned = badge.earned;

          return (
            <div
              key={badge.id}
              className={`flex flex-col justify-between rounded-xl border p-4 transition-all ${
                isEarned
                  ? 'border-raed-orange/30 bg-raed-sand/30 shadow-xs'
                  : 'border-raed-green/10 bg-white opacity-60'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      isEarned
                        ? 'bg-raed-orange text-white shadow-xs'
                        : 'bg-raed-green/10 text-raed-green/50'
                    }`}
                  >
                    {isEarned ? (
                      <Award className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Lock className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>

                  <span
                    className={`text-xs font-semibold ${
                      isEarned ? 'text-raed-orange-deep' : 'text-raed-green/50'
                    }`}
                  >
                    {isEarned ? 'شارات مكتسبة' : 'لم تُكتسب بعد'}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-raed-green">{badge.name}</h3>
                <p className="mt-1.5 text-xs text-raed-green/75 leading-relaxed">
                  {badge.description}
                </p>
              </div>

              {isEarned && badge.awardedAt ? (
                <div className="mt-4 pt-3 border-t border-raed-green/10 text-[11px] text-raed-green/60">
                  <span>تاريخ الاكتساب: </span>
                  <span className="tabular-nums font-medium text-raed-green/80">
                    {formatCairoDate(badge.awardedAt)}
                  </span>
                  <span className="mx-1 text-raed-green/40" aria-hidden="true">
                    ·
                  </span>
                  <span>توقيت القاهرة</span>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

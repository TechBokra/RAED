import { Stamp } from 'lucide-react';

import type { PassportView } from './types';

/** جواز رائد: أختام الجلسات (حضور ونشاط واحد على الأقل في أسبوعها) ومستوى بنسبة اكتمال الخطة. عرض صرف. */
export function PassportCard({ passport }: { passport: PassportView | null }) {
  return (
    <section
      aria-labelledby="passport-heading"
      className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-xs md:p-8"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-raed-green/10 text-raed-green">
          <Stamp className="h-6 w-6" aria-hidden="true" />
        </div>
        <div>
          <h2 id="passport-heading" className="text-lg font-bold text-raed-green">
            جواز رائد
          </h2>
          <p className="mt-1 text-xs text-raed-green/70">
            ختم لكل جلسة حضرتها وأنجزت فيها نشاطًا واحدًا على الأقل
          </p>
        </div>
      </div>

      {passport ? (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-xl font-black text-raed-green">
              {passport.levelName}
              <span className="ms-2 text-xs font-medium text-raed-green/70">
                المستوى {passport.levelIndex} من {passport.levelCount}
              </span>
            </p>
            <p className="text-sm font-bold tabular-nums text-raed-green">
              {passport.stamps} من {passport.planSessions} ختمًا
            </p>
          </div>
          <div
            role="progressbar"
            aria-label="اكتمال خطتك"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={passport.percent}
            className="h-3 overflow-hidden rounded-full bg-raed-green/10"
          >
            <div
              className="h-full rounded-full bg-raed-orange"
              style={{ width: `${passport.percent}%` }}
            />
          </div>
          {passport.nextLevelName && passport.nextLevelPercent !== null ? (
            <p className="text-xs text-raed-green/75">
              المستوى التالي «{passport.nextLevelName}» عند {passport.nextLevelPercent}% من خطتك
            </p>
          ) : (
            <p className="text-xs text-raed-green/75">وصلت إلى أعلى مستوى. أحسنت!</p>
          )}
          {passport.byDomain.length > 0 ? (
            <ul className="flex flex-wrap gap-2" aria-label="الأختام حسب المحور">
              {passport.byDomain.map((d) => (
                <li
                  key={d.label}
                  className="rounded-full bg-raed-cream px-3 py-1 text-xs font-bold text-raed-green"
                >
                  {d.label}: {d.stamps}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <p className="mt-5 text-sm text-raed-green/70">سيظهر جوازك بعد حضور أول جلسة.</p>
      )}
    </section>
  );
}

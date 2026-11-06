import { Award, Sparkles } from 'lucide-react';

export interface PointsSummaryProps {
  points?: number;
  badgesCount?: number;
}

export function PointsSummary({ points = 0, badgesCount = 0 }: PointsSummaryProps) {
  return (
    <section
      aria-labelledby="points-summary-heading"
      className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-xs md:p-8"
    >
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="points-summary-heading" className="text-lg font-bold text-raed-green">
            إنجازاتك ونقاطك
          </h2>
          <p className="mt-1 text-xs text-raed-green/70">
            كل خطوة وتحدٍّ تتمه يقربك من هدفك ويضيف لرصيدك
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-raed-green/80">
          <span>نقاط التحديات المستمرة</span>
          <span className="text-raed-green/70" aria-hidden="true">
            ·
          </span>
          <span>شارات الإتقان</span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Points Card */}
        <div className="flex items-center gap-4 rounded-xl border border-raed-green/10 bg-raed-cream/60 p-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-raed-orange/15 text-raed-orange">
            <Sparkles className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-medium text-raed-green/75">إجمالي النقاط</div>
            <div className="text-2xl font-black text-raed-green tabular-nums">
              {points}
              <span className="text-xs font-bold text-raed-orange-deep me-1"> نقطة</span>
            </div>
          </div>
        </div>

        {/* Badges Card */}
        <div className="flex items-center gap-4 rounded-xl border border-raed-green/10 bg-raed-cream/60 p-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-raed-green/10 text-raed-green">
            <Award className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-medium text-raed-green/75">عدد الشارات المكتسبة</div>
            <div className="text-2xl font-black text-raed-green tabular-nums">
              {badgesCount}
              <span className="text-xs font-bold text-raed-green/70 me-1"> شارة</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

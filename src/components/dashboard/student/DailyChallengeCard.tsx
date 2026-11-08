import { CheckCircle2, Send, Sparkles } from 'lucide-react';

import type { ChallengeOption } from './types';

export interface DailyChallengeCardProps {
  assignmentId?: string;
  prompt?: string;
  options?: ChallengeOption[] | null;
  /** نوع التحدي؛ «sequence» يعرض ترتيب الخطوات بدل الاختيار الواحد */
  challengeType?: string;
  action?: (formData: FormData) => void | Promise<void>;
  answered?: boolean;
  /** عنوان بديل (مسار الأسبوع: «مراجعة» مثلًا). الافتراضي «التحدي اليومي». */
  heading?: string;
  subtitle?: string;
  /** يميّز المعرّفات حين تظهر أكثر من بطاقة في الصفحة. */
  idPrefix?: string;
}

export function DailyChallengeCard({
  assignmentId,
  prompt,
  options,
  challengeType,
  action,
  answered = false,
  heading = 'التحدي اليومي',
  subtitle = 'تحدٍّ يومي قصير لتطبيق ما تعلمته في حياتك اليومية',
  idPrefix = 'daily-challenge',
}: DailyChallengeCardProps) {
  const hasContent = Boolean(assignmentId && prompt && options && options.length > 0);

  if (!hasContent) {
    return (
      <section
        aria-labelledby={`${idPrefix}-heading`}
        className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-xs md:p-8"
      >
        <div className="flex flex-col items-center justify-center text-center py-6">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-raed-sand/50 text-raed-green/70">
            <Sparkles className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 id={`${idPrefix}-heading`} className="text-lg font-bold text-raed-green">
            {heading}
          </h2>
          <p className="mt-2 text-sm text-raed-green/70">لا تحدي اليوم بعد</p>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby={`${idPrefix}-heading`}
      className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-xs md:p-8"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-raed-green/10 pb-4">
        <div>
          <h2 id={`${idPrefix}-heading`} className="text-lg font-bold text-raed-green">
            {heading}
          </h2>
          <p className="mt-1 text-xs text-raed-green/70">{subtitle}</p>
        </div>
        <div className="text-xs text-raed-green/70">
          <span>تطبيق عملي</span>
          <span className="mx-1.5 text-raed-green/70" aria-hidden="true">
            ·
          </span>
          <span>نقاط عند الإتمام</span>
        </div>
      </div>

      <div className="mt-6">
        {/* Prompt */}
        <div className="rounded-xl bg-raed-cream/70 p-4 border border-raed-green/10">
          <p className="text-sm font-semibold text-raed-green sm:text-base leading-relaxed">
            {prompt}
          </p>
        </div>

        {/* Form */}
        <form action={action} className="mt-5 space-y-4">
          <input type="hidden" name="assignmentId" value={assignmentId} />

          {challengeType === 'sequence' ? (
            <fieldset disabled={answered} className="space-y-3">
              <legend className="text-sm font-semibold text-raed-green">
                رتّب الخطوات: اختر لكل خطوة رقم موضعها (1 للأولى)
              </legend>
              {options?.map((option) => {
                const selectId = `${idPrefix}-pos-${assignmentId}-${option.id}`;
                return (
                  <div
                    key={option.id}
                    className="flex items-center gap-3 rounded-xl border border-raed-green/15 bg-white p-4 text-sm font-medium text-raed-green"
                  >
                    <label htmlFor={selectId} className="sr-only">
                      موضع الخطوة: {option.label}
                    </label>
                    <select
                      id={selectId}
                      name={`pos_${option.id}`}
                      required
                      defaultValue=""
                      disabled={answered}
                      className="h-10 w-16 shrink-0 rounded-lg border border-raed-green/30 bg-white text-center font-bold"
                    >
                      <option value="" disabled>
                        –
                      </option>
                      {options.map((_, i) => (
                        <option key={i + 1} value={i + 1}>
                          {i + 1}
                        </option>
                      ))}
                    </select>
                    <span className="leading-relaxed">{option.label}</span>
                  </div>
                );
              })}
            </fieldset>
          ) : (
            <fieldset disabled={answered} className="space-y-3">
              <legend className="sr-only">اختر إجابة واحدة للتحدي اليومي</legend>

              {options?.map((option) => {
                const inputId = `${idPrefix}-opt-${assignmentId}-${option.id}`;

                return (
                  <label
                    key={option.id}
                    htmlFor={inputId}
                    className={`flex items-start gap-3 rounded-xl border p-4 text-sm font-medium transition-colors ${
                      answered
                        ? 'border-raed-green/10 bg-gray-50/70 text-raed-green/70 cursor-not-allowed'
                        : 'border-raed-green/15 bg-white text-raed-green hover:border-raed-orange/40 hover:bg-raed-sand/20 cursor-pointer'
                    }`}
                  >
                    <input
                      id={inputId}
                      type="radio"
                      name="choice"
                      value={option.id}
                      disabled={answered}
                      className="mt-1 h-4 w-4 border-raed-green/30 text-raed-orange focus:ring-raed-orange disabled:opacity-50"
                    />
                    <span className="leading-relaxed">{option.label}</span>
                  </label>
                );
              })}
            </fieldset>
          )}

          {/* Answered Banner or Submit Button */}
          {answered ? (
            <div
              role="status"
              className="mt-6 flex items-center gap-3 rounded-xl bg-raed-green p-4 text-white shadow-xs"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20 text-raed-orange">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">أحسنت! أتممت تحدي اليوم</p>
                <p className="text-xs text-white/80 mt-0.5">
                  تم تسجيل إتمامك وإضافة نقاط التحدي إلى رصيدك
                </p>
              </div>
            </div>
          ) : (
            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-raed-orange px-6 py-3 text-sm font-bold text-white shadow-xs transition-all hover:bg-raed-orange-hover focus:outline-none focus:ring-2 focus:ring-raed-orange/40"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>إرسال الإجابة</span>
              </button>
            </div>
          )}
        </form>
      </div>
    </section>
  );
}

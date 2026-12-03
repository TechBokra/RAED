'use client';

import { AlertTriangle, Send } from 'lucide-react';
import { useState } from 'react';

import type {
  AttendanceStatus,
  InteractionLevel,
  ObjectivesCompletion,
  SessionReportFormInitialValues,
} from './types';

export interface SessionReportFormProps {
  sessionId: string;
  action?: string | ((formData: FormData) => void | Promise<void>);
  initialValues?: SessionReportFormInitialValues;
  isSubmitting?: boolean;
}

const INTERACTION_LEVEL_LABELS: Record<InteractionLevel, string> = {
  1: '١ - بحاجة لتشجيع مستمر',
  2: '٢ - هادئ ومستجيب عند الطلب',
  3: '٣ - تفاعل جيد ومتوازن',
  4: '٤ - تفاعل نشط ومبادر',
  5: '٥ - متفاعل بحماس وإبداع',
};

const OBJECTIVES_LABELS: Record<ObjectivesCompletion, string> = {
  not_achieved: 'لم تتحقق',
  partially_achieved: 'جزئيًا',
  achieved: 'تحققت',
};

export function SessionReportForm({
  sessionId,
  action,
  initialValues,
  isSubmitting = false,
}: SessionReportFormProps) {
  const [attendance, setAttendance] = useState<AttendanceStatus>(
    initialValues?.attendance ?? 'present',
  );
  const [interactionLevel, setInteractionLevel] = useState<InteractionLevel>(
    initialValues?.interactionLevel ?? 3,
  );
  const [objectivesCompletion, setObjectivesCompletion] = useState<ObjectivesCompletion>(
    initialValues?.objectivesCompletion ?? 'achieved',
  );
  const [summary, setSummary] = useState(initialValues?.summary ?? '');
  const [homeRecommendation, setHomeRecommendation] = useState(
    initialValues?.homeRecommendation ?? '',
  );

  const isAbsent = attendance === 'absent';

  return (
    <div className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-sm md:p-8">
      <div className="border-b border-raed-green/10 pb-4">
        <h2 className="text-xl font-bold text-raed-green">تقرير الجلسة التدريبية</h2>
        <p className="mt-1 text-xs text-raed-green/70">
          ملاحظات تربوية وتدريبية موجهة للأسرة بلغة مشجعة وداعمة لمهارات الطفل
        </p>
      </div>

      <form action={action} className="mt-6 space-y-6">
        {/* حقل sessionId المخفي */}
        <input type="hidden" name="sessionId" value={sessionId} />

        {/* 1. الحضور والغياب */}
        <fieldset>
          <legend className="text-sm font-bold text-raed-green">
            حالة الحضور <span className="text-raed-orange">*</span>
          </legend>
          <div className="mt-2.5 grid grid-cols-2 gap-3 sm:max-w-md">
            <label
              className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition ${
                attendance === 'present'
                  ? 'border-raed-green bg-raed-sand/50 text-raed-green'
                  : 'border-raed-green/15 bg-white text-raed-green/70 hover:bg-raed-sand/20'
              }`}
            >
              <input
                type="radio"
                name="attendance"
                value="present"
                checked={attendance === 'present'}
                onChange={() => setAttendance('present')}
                className="sr-only"
              />
              <span>حاضر</span>
            </label>

            <label
              className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition ${
                attendance === 'absent'
                  ? 'border-raed-green bg-raed-sand/50 text-raed-green'
                  : 'border-raed-green/15 bg-white text-raed-green/70 hover:bg-raed-sand/20'
              }`}
            >
              <input
                type="radio"
                name="attendance"
                value="absent"
                checked={attendance === 'absent'}
                onChange={() => setAttendance('absent')}
                className="sr-only"
              />
              <span>غائب</span>
            </label>
          </div>
        </fieldset>

        {/* إن اختير «غائب» تُخفى حقول مستوى التفاعل وتحقق الأهداف */}
        {!isAbsent && (
          <>
            {/* 2. مستوى التفاعل (1 إلى 5) */}
            <fieldset>
              <div className="flex items-center justify-between">
                <legend className="text-sm font-bold text-raed-green">
                  مستوى تفاعل الطفل أثناء الجلسة
                </legend>
                <span className="text-xs font-semibold text-raed-green/70 tabular-nums">
                  {INTERACTION_LEVEL_LABELS[interactionLevel]}
                </span>
              </div>
              <p className="mt-1 text-xs text-raed-green/60">
                تقييم مشاركة الطفل وحماسه لمهام الجلسة التدريبية
              </p>
              <div className="mt-3 grid grid-cols-5 gap-2 sm:max-w-md">
                {([1, 2, 3, 4, 5] as InteractionLevel[]).map((level) => {
                  const isSelected = interactionLevel === level;
                  return (
                    <label
                      key={level}
                      className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border p-3 text-center transition ${
                        isSelected
                          ? 'border-raed-green bg-raed-green text-white font-bold shadow-sm'
                          : 'border-raed-green/15 bg-white text-raed-green hover:bg-raed-sand/30 font-medium'
                      }`}
                    >
                      <input
                        type="radio"
                        name="interactionLevel"
                        value={level}
                        checked={isSelected}
                        onChange={() => setInteractionLevel(level)}
                        className="sr-only"
                      />
                      <span className="text-base tabular-nums">{level}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* 3. تحقق الأهداف (لم تتحقق / جزئيًا / تحققت) */}
            <fieldset>
              <legend className="text-sm font-bold text-raed-green">
                مدى تحقق أهداف الجلسة التدريبية
              </legend>
              <p className="mt-1 text-xs text-raed-green/60">
                مدى استيعاب وتطبيق الطفل للمهارة المستهدفة اليوم
              </p>
              <div className="mt-3 grid grid-cols-3 gap-3 sm:max-w-lg">
                {(['not_achieved', 'partially_achieved', 'achieved'] as ObjectivesCompletion[]).map(
                  (status) => {
                    const isSelected = objectivesCompletion === status;
                    return (
                      <label
                        key={status}
                        className={`flex cursor-pointer items-center justify-center rounded-xl border p-3 text-xs sm:text-sm font-semibold transition ${
                          isSelected
                            ? 'border-raed-green bg-raed-sand/60 text-raed-green ring-1 ring-raed-green'
                            : 'border-raed-green/15 bg-white text-raed-green/75 hover:bg-raed-sand/20'
                        }`}
                      >
                        <input
                          type="radio"
                          name="objectivesCompletion"
                          value={status}
                          checked={isSelected}
                          onChange={() => setObjectivesCompletion(status)}
                          className="sr-only"
                        />
                        <span>{OBJECTIVES_LABELS[status]}</span>
                      </label>
                    );
                  },
                )}
              </div>
            </fieldset>
          </>
        )}

        {/* 4. ملخص الجلسة (حتى 4000 حرف) */}
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="summary" className="text-sm font-bold text-raed-green">
              ملخص الجلسة وملاحظات المدرب
            </label>
            <span className="text-xs text-raed-green/60 tabular-nums">{summary.length} / 4000</span>
          </div>
          <p className="mt-1 text-xs text-raed-green/60">
            صياغة إيجابية تُبرز نقاط القوة وما تم إنجازه مع توجيه بنّاء لمهارات الطفل
          </p>
          <textarea
            id="summary"
            name="summary"
            rows={5}
            maxLength={4000}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="اكتب هنا ملخصًا إيجابيًا يركز على مهارات الطفل وتفاعله مع أنشطة الجلسة..."
            className="mt-2.5 w-full rounded-xl border border-raed-green/20 bg-white p-3.5 text-sm text-raed-green placeholder:text-raed-green/40 focus:border-raed-green focus:outline-none focus:ring-2 focus:ring-raed-green/20"
          />
        </div>

        {/* 5. توصية للمنزل (حتى 2000 حرف) */}
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="homeRecommendation" className="text-sm font-bold text-raed-green">
              توصية تطبيقية للمنزل والأسرة
            </label>
            <span className="text-xs text-raed-green/60 tabular-nums">
              {homeRecommendation.length} / 2000
            </span>
          </div>
          <p className="mt-1 text-xs text-raed-green/60">
            اقتراحات بسيطة ومحفزة لولي الأمر لدعم المهارة المستهدفة في البيئة اليومية
          </p>
          <textarea
            id="homeRecommendation"
            name="homeRecommendation"
            rows={3}
            maxLength={2000}
            value={homeRecommendation}
            onChange={(e) => setHomeRecommendation(e.target.value)}
            placeholder="اقتراح نشاط أسري خفيف أو تمرين عملي يعزز مهارات الطفل في المنزل..."
            className="mt-2.5 w-full rounded-xl border border-raed-green/20 bg-white p-3.5 text-sm text-raed-green placeholder:text-raed-green/40 focus:border-raed-green focus:outline-none focus:ring-2 focus:ring-raed-green/20"
          />
        </div>

        {/* زر الحفظ والإرسال */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-raed-green px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-raed-green/90 focus:outline-none focus:ring-2 focus:ring-raed-green focus:ring-offset-2 sm:w-auto disabled:opacity-50"
          >
            {isSubmitting ? (
              <span>جاري الحفظ...</span>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>حفظ التقرير وإرساله</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* تنبيه ثابت أسفل النموذج */}
      <div
        role="alert"
        className="mt-8 flex items-start gap-3 rounded-xl border border-raed-orange/30 bg-raed-sand/40 p-4 text-xs sm:text-sm text-raed-green"
      >
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-raed-orange" aria-hidden="true" />
        <div className="leading-relaxed font-semibold">
          أي مؤشر على أذى أو قلق شديد على الطفل يُبلَّغ فورًا للإدارة ولا يُدوَّن في التقرير فقط
        </div>
      </div>
    </div>
  );
}

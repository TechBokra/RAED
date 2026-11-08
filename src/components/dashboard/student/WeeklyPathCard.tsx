import { BookOpenCheck, CheckCircle2, Compass, Home, Moon } from 'lucide-react';

import { DailyChallengeCard } from './DailyChallengeCard';
import type { PathActivityView } from './types';

export interface WeeklyPathCardProps {
  today: PathActivityView | null;
  earlier?: PathActivityView[];
  weekDone: number;
  goal: number;
  phrase?: string | null;
  /** اسم المرشد الذي تُنسب إليه العبارة (من إعدادات اللوحة) */
  guideName?: string;
  /** الموسم الجاري (اسمه ورسالته) إن وُجد */
  season?: { name: string; message: string | null } | null;
  /** إرسال إجابة تحدٍّ أو مراجعة */
  answerAction?: (formData: FormData) => void | Promise<void>;
  /** إتمام مهمة أو تمهيد */
  completeAction?: (formData: FormData) => void | Promise<void>;
}

const SLOT_TITLES = {
  challenge: 'تحدي اليوم',
  review: 'مراجعة',
  mission: 'مهمة تطبيق',
  preview: 'تمهيد للجلسة القادمة',
} as const;

const SLOT_SUBTITLES = {
  challenge: 'تحدٍّ قصير من موضوع جلستك',
  review: 'تذكّر معنا شيئًا من جلسة سابقة',
  mission: 'مهمة صغيرة تجرّبها في بيتك',
  preview: 'فكّر قبل جلستك القادمة',
} as const;

const COMPLETE_TEXT = { mission: 'جرّبتُها', preview: 'قرأتُ ذلك' } as const;

function GoalProgress({ done, goal }: { done: number; goal: number }) {
  const shown = Math.min(done, goal);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div
        role="img"
        aria-label={`أنجزت ${done} من ${goal} هذا الأسبوع`}
        className="flex items-center gap-1.5"
      >
        {Array.from({ length: goal }, (_, i) => (
          <span
            key={i}
            aria-hidden="true"
            className={`h-3 w-3 rounded-full ${i < shown ? 'bg-raed-orange' : 'bg-raed-green/15'}`}
          />
        ))}
      </div>
      <p className="text-xs font-medium text-raed-green/80">
        {done >= goal ? 'حققت هدف هذا الأسبوع' : `هدف الأسبوع: ${goal} أنشطة (أنجزت ${done})`}
      </p>
    </div>
  );
}

function ActivityBody({
  activity,
  answerAction,
  completeAction,
  idPrefix,
}: {
  activity: PathActivityView;
  answerAction: WeeklyPathCardProps['answerAction'];
  completeAction: WeeklyPathCardProps['completeAction'];
  idPrefix: string;
}) {
  if (activity.slot === 'challenge' || activity.slot === 'review') {
    return (
      <DailyChallengeCard
        {...(activity.assignmentId ? { assignmentId: activity.assignmentId } : {})}
        {...(activity.prompt ? { prompt: activity.prompt } : {})}
        {...(activity.challengeType ? { challengeType: activity.challengeType } : {})}
        options={activity.options ?? []}
        {...(answerAction ? { action: answerAction } : {})}
        answered={activity.done}
        heading={SLOT_TITLES[activity.slot]}
        subtitle={SLOT_SUBTITLES[activity.slot]}
        idPrefix={idPrefix}
      />
    );
  }

  const Icon = activity.slot === 'mission' ? Home : Compass;
  return (
    <section
      aria-labelledby={`${idPrefix}-heading`}
      className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-xs md:p-8"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-raed-orange/15 text-raed-orange">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
        <div>
          <h2 id={`${idPrefix}-heading`} className="text-lg font-bold text-raed-green">
            {SLOT_TITLES[activity.slot]}
          </h2>
          <p className="mt-1 text-xs text-raed-green/70">{SLOT_SUBTITLES[activity.slot]}</p>
        </div>
      </div>
      {activity.body ? (
        <p className="mt-5 rounded-xl border border-raed-green/10 bg-raed-cream/70 p-4 text-sm font-semibold leading-relaxed text-raed-green sm:text-base">
          {activity.body}
        </p>
      ) : null}
      {activity.done ? (
        <div
          role="status"
          className="mt-5 flex items-center gap-3 rounded-xl bg-raed-green p-4 text-white shadow-xs"
        >
          <CheckCircle2 className="h-6 w-6 text-raed-orange" aria-hidden="true" />
          <p className="text-sm font-bold">أحسنت! أتممت هذا النشاط</p>
        </div>
      ) : completeAction ? (
        <form action={completeAction} className="mt-5 flex justify-end">
          <input type="hidden" name="activityId" value={activity.id} />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-raed-orange px-6 py-3 text-sm font-bold text-white shadow-xs transition-all hover:bg-raed-orange-hover focus:outline-none focus:ring-2 focus:ring-raed-orange/40"
          >
            <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
            <span>{COMPLETE_TEXT[activity.slot]}</span>
          </button>
        </form>
      ) : null}
    </section>
  );
}

/** رحلة الأسبوع: نشاط اليوم (أو راحة)، ما فات داخل مهلة الإجابة، والهدف الأسبوعي. عرض صرف بلا اتصال بالقاعدة. */
export function WeeklyPathCard({
  today,
  earlier = [],
  weekDone,
  goal,
  phrase,
  guideName,
  season,
  answerAction,
  completeAction,
}: WeeklyPathCardProps) {
  return (
    <div className="space-y-4">
      <section
        aria-labelledby="weekly-path-heading"
        className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-xs md:p-8"
      >
        <h2 id="weekly-path-heading" className="text-lg font-bold text-raed-green">
          رحلتك هذا الأسبوع
        </h2>
        {season ? (
          <div
            role="note"
            className="mt-3 rounded-xl border border-raed-orange/30 bg-raed-orange/10 p-3"
          >
            <p className="text-sm font-bold text-raed-green">{season.name}</p>
            {season.message ? (
              <p className="mt-1 text-sm leading-relaxed text-raed-green/85">{season.message}</p>
            ) : null}
          </div>
        ) : null}
        <div className="mt-3">
          <GoalProgress done={weekDone} goal={goal} />
        </div>
        {phrase ? (
          <p className="mt-4 text-sm leading-relaxed text-raed-green/85">
            {guideName ? <span className="font-bold text-raed-orange">{guideName}: </span> : null}
            {phrase}
          </p>
        ) : null}
      </section>

      {today ? (
        <ActivityBody
          activity={today}
          answerAction={answerAction}
          completeAction={completeAction}
          idPrefix={`path-${today.id}`}
        />
      ) : (
        <section
          aria-labelledby="path-rest-heading"
          className="flex flex-col items-center rounded-2xl border border-raed-green/10 bg-white p-6 py-10 text-center shadow-xs"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-raed-sand/50 text-raed-green/70">
            <Moon className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 id="path-rest-heading" className="text-lg font-bold text-raed-green">
            لا نشاط جديد اليوم
          </h2>
          <p className="mt-2 text-sm text-raed-green/70">
            خذ استراحتك، وسنكمل الرحلة في الموعد القادم.
          </p>
        </section>
      )}

      {earlier.length > 0 ? (
        <div className="space-y-4">
          <h2 className="text-base font-bold text-raed-green">ما زال متاحًا لك</h2>
          {earlier.map((a) => (
            <ActivityBody
              key={a.id}
              activity={a}
              answerAction={answerAction}
              completeAction={completeAction}
              idPrefix={`path-${a.id}`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

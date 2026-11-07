import { z } from 'zod';

/** حد نجاح الاختبارين (التقديمي والنهائي). نفس القيمة في record_trainer_step. */
export const PASS_SCORE = 70;

/** مراحل الاعتماد بالترتيب كما في دليل اعتماد المدربين V1.1. الترتيب مفروض في القاعدة. */
export const PIPELINE_STEPS = [
  {
    key: 'initial_test',
    label: 'الاختبار التقديمي',
    test: true,
    hint: 'تخصص وخصائص النمو وإدارة الجلسات',
  },
  {
    key: 'documents',
    label: 'مراجعة المستندات',
    test: false,
    hint: 'المؤهل وشهادات الخبرة قبل المقابلة',
  },
  {
    key: 'interview',
    label: 'المقابلة',
    test: false,
    hint: 'مهارات شخصية وجلسات تجريبية لفئتين عمريتين',
  },
  {
    key: 'training',
    label: 'التدريب المشترك',
    test: false,
    hint: 'منهجية رائد وإدارة الجلسة عن بعد',
  },
  {
    key: 'final_test',
    label: 'الاختبار النهائي',
    test: true,
    hint: 'اختبار استيعاب نهاية التدريب',
  },
  {
    key: 'practice',
    label: 'التدريب العملي',
    test: false,
    hint: 'مراقبة جلسات حقيقية وجلسات تحت إشراف',
  },
] as const;

export type PipelineStepKey = (typeof PIPELINE_STEPS)[number]['key'];
export type PipelineStatus = 'pending' | 'passed' | 'failed';

export type PipelineStepState = {
  step: PipelineStepKey;
  status: PipelineStatus;
  score: number | null;
  note: string | null;
  recordedAt: string | null;
};

export const PIPELINE_STATUS_LABELS: Record<PipelineStatus, string> = {
  pending: 'لم تبدأ',
  passed: 'اجتاز',
  failed: 'لم يجتز',
};

const STEP_KEYS = PIPELINE_STEPS.map((s) => s.key) as [PipelineStepKey, ...PipelineStepKey[]];

/** كل المراحل بترتيبها، والناقص يظهر «لم تبدأ». */
export function fillPipeline(
  rows: Array<{
    step: string;
    status: string;
    score: number | null;
    note: string | null;
    recordedAt: string;
  }>,
): PipelineStepState[] {
  return PIPELINE_STEPS.map(({ key }) => {
    const r = rows.find((x) => x.step === key);
    const status: PipelineStatus =
      r?.status === 'passed' || r?.status === 'failed' ? r.status : 'pending';
    return {
      step: key,
      status,
      score: r?.score ?? null,
      note: r?.note ?? null,
      recordedAt: r?.recordedAt ?? null,
    };
  });
}

/** عدد المراحل المجتازة والمرحلة التالية (أول مرحلة غير مجتازة). */
export function pipelineProgress(steps: PipelineStepState[]) {
  const passed = steps.filter((s) => s.status === 'passed').length;
  const next = steps.find((s) => s.status !== 'passed') ?? null;
  return { passed, total: steps.length, complete: passed === steps.length, next };
}

export const trainerStepSchema = z
  .object({
    instructorId: z.uuid('مدرب غير صالح'),
    step: z.enum(STEP_KEYS, 'مرحلة غير صالحة'),
    status: z.enum(['pending', 'passed', 'failed'], 'اختر النتيجة'),
    score: z.coerce.number().int('الدرجة عدد صحيح').min(0).max(100).optional(),
    note: z.string().trim().max(500, 'الملاحظة طويلة (500 حرف كحد أقصى)').optional(),
  })
  .superRefine((v, ctx) => {
    const isTest = PIPELINE_STEPS.find((s) => s.key === v.step)?.test ?? false;
    if (!isTest || v.status === 'pending') return;
    if (v.score === undefined) {
      ctx.addIssue({ code: 'custom', path: ['score'], message: 'أدخل درجة الاختبار من 0 إلى 100' });
    } else if (v.status === 'passed' && v.score < PASS_SCORE) {
      ctx.addIssue({
        code: 'custom',
        path: ['score'],
        message: `حد النجاح ${PASS_SCORE}: الدرجة ${v.score} لا تكفي`,
      });
    } else if (v.status === 'failed' && v.score >= PASS_SCORE) {
      ctx.addIssue({
        code: 'custom',
        path: ['score'],
        message: `الدرجة ${v.score} ناجحة (حد النجاح ${PASS_SCORE})`,
      });
    }
  });

/** تسجيل (أو إلغاء) إتمام وحدة حماية الطفل. */
export const moduleSchema = z.object({
  instructorId: z.uuid('مدرب غير صالح'),
  done: z.enum(['true', 'false'], 'قيمة غير صالحة'),
});

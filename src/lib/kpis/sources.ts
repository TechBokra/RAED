import { z } from 'zod';

import { percent } from '@/lib/kpis/kpis';

/** ناتج `admin_signup_sources`: أعداد مجمّعة حسب مصدر/وسيط/حملة، بلا هوية. */
const sourcesSchema = z.object({
  days: z.number(),
  signups: z.number(),
  tracked: z.number(),
  referred: z.number(),
  rows: z.array(
    z.object({
      source: z.string(),
      medium: z.string(),
      campaign: z.string(),
      signups: z.number(),
      paid: z.number(),
    }),
  ),
});

export type SignupSources = z.infer<typeof sourcesSchema>;

export function parseSignupSources(raw: unknown): SignupSources | null {
  const parsed = sourcesSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** وصف القناة للعرض: «facebook / cpc / spring» وما غاب منها يُحذف. */
export function sourceLabel(row: { source: string; medium: string; campaign: string }): string {
  const parts = [row.source, row.medium, row.campaign].filter((p) => p !== '');
  return parts.length > 0 ? parts.join(' / ') : 'بلا وسوم (دعوة صديق فقط)';
}

/** نسبة المسجَّلين الذين عُرف مصدرهم؛ null حين لا تسجيلات (لا «٠٪» مضلِّلة). */
export function trackedShare(s: SignupSources): number | null {
  return percent(s.tracked, s.signups);
}

import 'server-only';

import { z } from 'zod';

import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

const summarySchema = z.object({ code: z.string(), invited: z.number() });

export type ReferralSummary = z.infer<typeof summarySchema>;

/**
 * كود دعوة ولي الأمر وعدد من سجّلوا به (دالة `my_referral_summary`، تُنشئ الكود عند أول طلب).
 * null عند أي فشل أو شكل غير متوقع: لا نعرض كودًا مشكوكًا فيه.
 */
export async function getReferralSummary(): Promise<ReferralSummary | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('my_referral_summary');
  if (error) {
    log.error('my_referral_summary failed', { code: error.code });
    return null;
  }
  const parsed = summarySchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

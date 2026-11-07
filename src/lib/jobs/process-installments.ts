import 'server-only';

import { log } from '@/lib/log';
import { createAdminSupabase } from '@/lib/supabase/admin';

export type InstallmentsJobResult =
  | { ok: true; reminded: number; late: number; paused: number }
  | { ok: false; reason: 'not_configured' | 'failed' };

/**
 * مهمة يومية للأقساط: تذكير قبل الاستحقاق، وتنبيه عند التأخر، وإيقاف اختياري بعد المهلة.
 * المهلة والتذكير والإيقاف التلقائي كلها من إعدادات اللوحة (قاعدة البيانات)، وهذه الدالة لا تحمل أي رقم.
 */
export async function processInstallments(): Promise<InstallmentsJobResult> {
  const admin = createAdminSupabase();
  if (!admin) return { ok: false, reason: 'not_configured' };
  const { data, error } = await admin.rpc('process_installment_reminders');
  if (error) {
    log.error('process_installment_reminders failed', { code: error.code });
    return { ok: false, reason: 'failed' };
  }
  const r = (data ?? {}) as { reminded?: number; late?: number; paused?: number };
  return { ok: true, reminded: r.reminded ?? 0, late: r.late ?? 0, paused: r.paused ?? 0 };
}

import 'server-only';

import { consentsComplete, CURRENT_CONSENT_VERSION } from '@/lib/legal/consent';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

/** هل وافق الولي الحالي على كل البنود بالنسخة الحالية؟ null = تعذّر التحقق (لا نفترض الموافقة). */
export async function hasCurrentConsents(): Promise<boolean | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('guardian_consents')
    .select('kind')
    .eq('version', CURRENT_CONSENT_VERSION);
  if (error) {
    log.error('hasCurrentConsents failed', { code: error.code });
    return null;
  }
  return consentsComplete(data.map((r) => r.kind));
}

import 'server-only';

import { createClient } from '@supabase/supabase-js';

import { readPublicEnv } from '@/lib/env';
import type { Database } from '@/types/supabase';

/**
 * عميل قراءة عامة بلا جلسة ولا كوكيز (المفتاح العام، فتبقى RLS سارية وتُرجع ما يراه الزائر فقط).
 * يُستعمل لمحتوى الصفحات العامة الذي يُخزَّن مؤقتًا ويُشارَك بين كل الزوار؛ لا يُستعمل أبدًا لبيانات مستخدم بعينه.
 * عدم قراءة الكوكيز هو ما يتيح توليد الصفحات العامة ساكنة (ISR) بدل تنفيذ دالة خادم لكل زيارة.
 */
export function createPublicSupabase() {
  const env = readPublicEnv();
  if (!env) return null;
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

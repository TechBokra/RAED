import { createBrowserClient } from '@supabase/ssr';
import { readPublicEnv } from '@/lib/env';
import type { Database } from '@/types/supabase';

/** عميل المتصفح (المفتاح العام + جلسة المستخدم؛ RLS تحرس كل شيء). */
export function createBrowserSupabase() {
  const env = readPublicEnv();
  if (!env) return null;
  return createBrowserClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

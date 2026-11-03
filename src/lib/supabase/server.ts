import 'server-only';

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

import { readPublicEnv } from '@/lib/env';
import type { Database } from '@/types/supabase';

/**
 * عميل الخادم بجلسة المستخدم الحالي (المفتاح العام، فتبقى RLS سارية).
 * هذا هو العميل الافتراضي لكل قراءة وكتابة باسم المستخدم.
 */
export async function createServerSupabase() {
  // نقرأ الكوكيز أولًا دائمًا: يجعل أي صفحة تستعمل الجلسة ديناميكية حتى لو غابت المتغيرات وقت البناء
  // (وإلا تُولَّد ساكنة وتحوّل الجميع لصفحة الدخول).
  const cookieStore = await cookies();
  const env = readPublicEnv();
  if (!env) return null;
  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (items) => {
          try {
            items.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // استُدعي من Server Component: الكتابة غير ممكنة هنا، و`proxy.ts` يجدّد الجلسة.
          }
        },
      },
    },
  );
}

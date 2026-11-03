import 'server-only';

import { createClient } from '@supabase/supabase-js';

import { readPublicEnv, readServerEnv } from '@/lib/env';
import type { Database } from '@/types/supabase';

/**
 * عميل service_role: **يتجاوز RLS**. للخادم فقط، ولأعمال لا يملكها المستخدم:
 * إنشاء حسابات الأطفال، المهام الدورية، إشعارات النظام.
 *
 * قبل استدعائه تحقّق من هوية المستخدم وصلاحيته (requireRole/requirePermission)،
 * ولا تمرّر له مدخلات المستخدم كما هي. يرجع null إن لم يُضبط المفتاح.
 */
export function createAdminSupabase() {
  const pub = readPublicEnv();
  const srv = readServerEnv();
  if (!pub || !srv) return null;
  return createClient<Database>(pub.NEXT_PUBLIC_SUPABASE_URL, srv.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

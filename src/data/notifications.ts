import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';

export type NotificationRow = {
  id: string;
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: string;
};

/** عدد غير المقروء للمستخدم الحالي (RLS تحصرها فيه). يرجع 0 عند الفشل لأن العدّاد زينة لا قرار. */
export async function getUnreadCount(): Promise<number> {
  const supabase = await createServerSupabase();
  if (!supabase) return 0;
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null);
  return error ? 0 : (count ?? 0);
}

export async function getNotifications(limit = 50): Promise<NotificationRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('notifications')
    .select('id, title, message, link, read_at, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return null;
  return data.map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    link: n.link,
    read: n.read_at !== null,
    createdAt: n.created_at,
  }));
}

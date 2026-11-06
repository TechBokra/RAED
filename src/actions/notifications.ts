'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireUser } from '@/lib/auth/session';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

/** نكتب read_at فقط؛ سياسة القاعدة ومُشغِّلها يمنعان أي تعديل آخر أو تعديل إشعار غيرك. */
export async function markNotificationReadAction(formData: FormData): Promise<void> {
  await requireUser();
  const id = z.uuid().safeParse(formData.get('id'));
  if (!id.success) return;
  const supabase = await createServerSupabase();
  if (!supabase) return;
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id.data)
    .is('read_at', null);
  if (error) log.error('markNotificationRead failed', { code: error.code });
  revalidatePath('/notifications');
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const profile = await requireUser();
  const supabase = await createServerSupabase();
  if (!supabase) return;
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('recipient_id', profile.id)
    .is('read_at', null);
  if (error) log.error('markAllNotificationsRead failed', { code: error.code });
  revalidatePath('/notifications');
}

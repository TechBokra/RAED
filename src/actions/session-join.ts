'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getSessionJoinView } from '@/data/session-join';
import { requireUser } from '@/lib/auth/session';
import { createMeetingToken, ensureRoom } from '@/lib/daily-client';
import { log } from '@/lib/log';
import { createAdminSupabase } from '@/lib/supabase/admin';

const idSchema = z.object({ sessionId: z.uuid() });

/**
 * الدخول لغرفة الجلسة: يتحقق أن المستخدم طرف في الجلسة وأن نافذة الدخول مفتوحة،
 * ينشئ الغرفة الخاصة عند الحاجة، ويصدر تذكرة شخصية قصيرة العمر ثم يوجّه إلى Daily.
 */
export async function joinSessionAction(formData: FormData): Promise<void> {
  const profile = await requireUser();
  const parsed = idSchema.safeParse({ sessionId: formData.get('sessionId') });
  if (!parsed.success) redirect('/');
  const sessionId = parsed.data.sessionId;
  const back = `/session/${sessionId}`;

  const view = await getSessionJoinView(sessionId);
  if (!view) redirect('/');
  if (view.window.state !== 'open') redirect(`${back}?e=window`);

  const room = await ensureRoom(sessionId, view.scheduledAt);
  if (!room) redirect(`${back}?e=room`);

  // نحفظ اسم الغرفة ورابطها على الجلسة (الكتابة للخادم فقط). فشل الحفظ لا يمنع الدخول.
  const admin = createAdminSupabase();
  if (admin) {
    const { error } = await admin
      .from('sessions')
      .update({ room_name: room.name, room_url: room.url })
      .eq('id', sessionId);
    if (error) log.error('save session room failed', { code: error.code });
  }

  const token = await createMeetingToken({
    sessionId,
    userName: profile.fullName.split(' ')[0] ?? 'مشارك',
    isOwner: view.role === 'instructor',
    expiresAt: view.window.expiresAt,
  });
  if (!token) redirect(`${back}?e=room`);

  redirect(`${room.url}?t=${encodeURIComponent(token)}`);
}

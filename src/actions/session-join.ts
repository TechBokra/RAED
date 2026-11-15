'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getSessionRecordingState } from '@/data/sessions/recording';
import { getSessionJoinView } from '@/data/sessions/session-join';
import { requireUser } from '@/lib/auth/session';
import { createMeetingToken, ensureRoom } from '@/lib/integrations/daily-client';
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
  // جلسة ملغاة أو غير مجدولة لا تُفتح غرفتها ولو كانت نافذتها الزمنية قائمة (تدقيق 15 نوفمبر، ك-6).
  if (view.status === 'cancelled' || view.status === 'unscheduled') redirect(`${back}?e=window`);
  if (view.window.state !== 'open') redirect(`${back}?e=window`);

  // التسجيل: الإعداد مفتوح ووافق ولي الأمر. الغرفة تُهيّأ عند إنشائها، والتذكرة تبدأه للمدرب فقط.
  const { recorded: wantRecording } = await getSessionRecordingState(sessionId);
  const room = await ensureRoom(sessionId, view.scheduledAt, wantRecording);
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
    // لا يبدأ إلا لغرفة مهيّأة فعلًا ولاشتراك موافِق (سُحبت الموافقة بعد إنشاء الغرفة = لا تسجيل).
    startRecording: wantRecording && room.recording,
  });
  if (!token) redirect(`${back}?e=room`);

  redirect(`${room.url}?t=${encodeURIComponent(token)}`);
}

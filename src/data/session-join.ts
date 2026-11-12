import 'server-only';

import { type JoinWindow, joinWindow } from '@/lib/integrations/daily';
import { createServerSupabase } from '@/lib/supabase/server';

export type SessionJoinView = {
  id: string;
  position: number;
  scheduledAt: string;
  status: string;
  window: JoinWindow;
  role: 'instructor' | 'guardian' | 'student';
};

/** معلومات صفحة الجلسة لأحد أطرافها فقط (RLS + session_party_role). null لغير الأطراف. */
export async function getSessionJoinView(sessionId: string): Promise<SessionJoinView | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const [{ data: session, error }, { data: role }] = await Promise.all([
    supabase
      .from('sessions')
      .select('id, position, scheduled_at, status')
      .eq('id', sessionId)
      .maybeSingle(),
    supabase.rpc('session_party_role', { p_session: sessionId }),
  ]);
  if (error || !session || !session.scheduled_at) return null;
  if (role !== 'instructor' && role !== 'guardian' && role !== 'student') return null;

  return {
    id: session.id,
    position: session.position,
    scheduledAt: session.scheduled_at,
    status: session.status,
    window: joinWindow(session.scheduled_at),
    role,
  };
}

export function isDailyConfigured(): boolean {
  const k = process.env.DAILY_API_KEY?.trim();
  return Boolean(k && k.length >= 20);
}

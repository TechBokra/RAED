/**
 * منطق غرف الجلسات (Daily) النقي: نافذة الدخول وبناء طلبات الغرفة والتذكرة. لا شبكة هنا (الاختبار سهل).
 *
 * قواعد حماية الطفل (AI-BRIEF):
 *  - غرفة خاصة بتذاكر دخول شخصية قصيرة العمر؛ لا رابط عام يُتداول.
 *  - التسجيل غير مفعّل: لا نضبط خصائص التسجيل أبدًا.
 *  - عدد الحضور محدود (طفل + مدرب + ولي الأمر).
 */

export const SESSION_MINUTES = 40;
const OPENS_BEFORE_MS = 10 * 60 * 1000;
const CLOSES_AFTER_MS = (SESSION_MINUTES + 20) * 60 * 1000;

export type JoinWindow =
  { state: 'too_early'; opensAt: Date } | { state: 'open'; expiresAt: Date } | { state: 'closed' };

/** تفتح الغرفة قبل الموعد بـ10 دقائق وتُغلق بعد نهاية الجلسة بـ20 دقيقة. */
export function joinWindow(scheduledAtIso: string, now: Date = new Date()): JoinWindow {
  const start = new Date(scheduledAtIso).getTime();
  if (Number.isNaN(start)) return { state: 'closed' };
  const t = now.getTime();
  if (t < start - OPENS_BEFORE_MS)
    return { state: 'too_early', opensAt: new Date(start - OPENS_BEFORE_MS) };
  if (t > start + CLOSES_AFTER_MS) return { state: 'closed' };
  return { state: 'open', expiresAt: new Date(start + CLOSES_AFTER_MS) };
}

export function roomNameFor(sessionId: string): string {
  return `raed-${sessionId}`;
}

export function buildRoomRequest(sessionId: string, scheduledAtIso: string) {
  const exp = Math.floor((new Date(scheduledAtIso).getTime() + CLOSES_AFTER_MS) / 1000);
  return {
    name: roomNameFor(sessionId),
    privacy: 'private' as const,
    properties: {
      exp,
      eject_at_room_exp: true,
      max_participants: 3,
      enable_chat: false,
      enable_screenshare: false,
    },
  };
}

export function buildTokenRequest(params: {
  sessionId: string;
  userName: string;
  isOwner: boolean;
  expiresAt: Date;
}) {
  return {
    properties: {
      room_name: roomNameFor(params.sessionId),
      user_name: params.userName.slice(0, 40),
      is_owner: params.isOwner,
      exp: Math.floor(params.expiresAt.getTime() / 1000),
    },
  };
}

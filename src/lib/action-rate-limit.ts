import 'server-only';

import { headers } from 'next/headers';

import { allowRequest, clientKeyFromHeaders } from '@/lib/rate-limit';

/**
 * حدود نقاط الدخول العامة (إجراءات الخادم التي يصلها الزائر بلا حساب) لكل عنوان.
 * في ذاكرة كل نسخة خادم فقط: تكبح التجريب الآلي العارض (تخمين كلمات مرور، تسجيل جماعي، إغراق الطلبات)
 * ولا تغني عن حدود Supabase Auth ولا عن قاعدة حماية على مستوى المنصة (انظر docs/roadmap.md 2.8).
 */
export const ACTION_LIMITS = {
  signIn: { limit: 10, windowMs: 10 * 60_000 },
  signUp: { limit: 5, windowMs: 60 * 60_000 },
  passwordReset: { limit: 5, windowMs: 60 * 60_000 },
  joinRequest: { limit: 5, windowMs: 60 * 60_000 },
} as const;

export type ActionScope = keyof typeof ACTION_LIMITS;

export const TOO_MANY_ATTEMPTS = 'محاولات كثيرة في وقت قصير. انتظر قليلًا ثم حاول مرة أخرى.';

/** هل يُسمح بمحاولة جديدة من عنوان هذا الطلب ضمن هذا النطاق؟ تزيد العدّاد في كل استدعاء. */
export async function actionAllowed(scope: ActionScope): Promise<boolean> {
  const { limit, windowMs } = ACTION_LIMITS[scope];
  const ip = clientKeyFromHeaders(await headers());
  return allowRequest(`action:${scope}:${ip}`, limit, windowMs);
}

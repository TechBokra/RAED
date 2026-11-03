/**
 * أنواع بيانات مكوّنات العرض الصرفة للوحة تحكم الطالب (الطفل).
 * تعتمد على props فقط بدون أي استيراد من Supabase أو مكتبات خارجية.
 */

export interface BadgeItem {
  id: string;
  name: string;
  description: string;
  earned: boolean;
  awardedAt?: string; // ISO 8601 string (e.g. 2026-11-03T10:00:00Z)
}

export interface ChallengeOption {
  id: string;
  label: string;
}

export interface StudentSessionData {
  id: string;
  scheduledAt: string; // ISO 8601 string (e.g. 2026-11-10T15:00:00Z)
  instructorName?: string;
}

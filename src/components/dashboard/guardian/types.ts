/**
 * أنواع بيانات مكوّنات العرض الصرفة للوحة تحكم ولي الأمر.
 * تستخدم نصوصًا وتواريخ بصيغة ISO بدون أي اعتماد على مكتبات خارجية أو Supabase.
 */

export interface ChildItem {
  id: string;
  fullName: string;
  ageGroup: string;
}

export type EnrollmentStatus =
  'pending_payment' | 'awaiting_verification' | 'active' | 'paused' | 'completed' | 'cancelled';

export interface EnrollmentData {
  id: string;
  status: EnrollmentStatus;
  completedSessions: number;
  totalSessions: number;
  packageName?: string;
}

export interface UpcomingSessionData {
  id: string;
  scheduledAt: string; // ISO 8601 (e.g. 2026-11-10T15:00:00Z)
  rescheduleHref?: string;
}

export interface WeeklyReportData {
  id: string;
  sessionDate: string; // ISO 8601
  attended: boolean;
  skillLearned: string;
  /** ملخص المدرب للأسرة (اختياري). */
  summary?: string;
  homeRecommendation: string;
  /** ما كيّفه المدرب داخل الجلسة (اختياري). */
  adaptationNote?: string;
  /** سبب استبدال/تبديل اعتمده المشرف (اختياري). */
  adaptationReason?: string;
}

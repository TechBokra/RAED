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

export type PathSlot = 'challenge' | 'review' | 'mission' | 'preview';

/** نشاط واحد من مسار الأسبوع كما تعرضه الواجهة (التحدي والمراجعة يحملان السؤال وخياراته). */
export interface PathActivityView {
  id: string;
  slot: PathSlot;
  title: string;
  body: string | null;
  done: boolean;
  assignedFor?: string;
  assignmentId?: string;
  prompt?: string;
  challengeType?: string;
  options?: ChallengeOption[];
}

export interface PassportView {
  stamps: number;
  planSessions: number;
  percent: number;
  levelName: string;
  levelIndex: number;
  levelCount: number;
  nextLevelName: string | null;
  nextLevelPercent: number | null;
  byDomain: Array<{ label: string; stamps: number }>;
}

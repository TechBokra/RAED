/**
 * أنواع بيانات مكوّنات العرض الصرفة للوحة تحكم المدرب.
 * تعتمد على props فقط بدون أي استيراد من Supabase أو وصول مباشر للبيانات.
 */

export interface InstructorSessionItem {
  id: string;
  childFirstName: string; // اسم الطفل الأول فقط (لا اسم عائلة) للحفاظ على الخصوصية
  ageGroup: string; // الفئة العمرية (مثل «٦–٨ سنوات» أو «٩–١١ سنة»)
  sessionNumber: number; // رقم الجلسة
  sessionTitle: string; // عنوان الجلسة
  scheduledAt: string; // ISO 8601 (مثل 2026-11-10T14:00:00Z)
  reportHref?: string; // رابط الانتقال لكتابة التقرير (اختياري)
}

export type AttendanceStatus = 'present' | 'absent';

export type ObjectivesCompletion = 'not_achieved' | 'partially_achieved' | 'achieved';

export type InteractionLevel = 1 | 2 | 3 | 4 | 5;

export interface SessionReportFormInitialValues {
  attendance?: AttendanceStatus;
  interactionLevel?: InteractionLevel;
  objectivesCompletion?: ObjectivesCompletion;
  summary?: string;
  homeRecommendation?: string;
}

/** ثوابت وتسميات طلب الانضمام للمدربين (بلا Zod: يستوردها نموذج التقديم في المتصفح). */

export const AGE_BANDS = ['6-9', '10-12', '13-15', '16-18'] as const;
export const DOMAINS = ['psychological', 'social', 'religious', 'health', 'personal'] as const;
export const DEGREES = ['bachelor', 'master', 'doctorate'] as const;
export const TECH_SKILLS = ['video_calls', 'interactive_tools', 'equipment'] as const;
export type RequestStatus = 'new' | 'reviewing' | 'accepted' | 'rejected';

export const DEGREE_LABELS: Record<string, string> = {
  bachelor: 'بكالوريوس / ليسانس',
  master: 'ماجستير',
  doctorate: 'دكتوراه',
};

export const TECH_SKILL_LABELS: Record<string, string> = {
  video_calls: 'أجيد الجلسات عبر مكالمات الفيديو',
  interactive_tools: 'أستعمل أدوات تفاعلية (لوحات، ألعاب، عروض)',
  equipment: 'لدي جهاز وإنترنت مستقر وبيئة هادئة',
};

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  new: 'جديد',
  reviewing: 'قيد المراجعة',
  accepted: 'مقبول',
  rejected: 'مرفوض',
};

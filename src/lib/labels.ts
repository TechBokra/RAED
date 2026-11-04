import type { UserRole } from '@/lib/auth/roles';

/** تسميات عربية لقيم القاعدة (للعرض فقط). */
export const DOMAIN_LABELS: Record<string, string> = {
  psychological: 'نفسي',
  social: 'اجتماعي',
  religious: 'ديني',
  health: 'صحي',
  personal: 'شخصي',
};

export const ENROLLMENT_STATUS_LABELS: Record<string, string> = {
  pending_payment: 'في انتظار الدفع',
  awaiting_verification: 'بانتظار تأكيد الدفع',
  active: 'نشط',
  paused: 'موقوف',
  completed: 'مكتمل',
  cancelled: 'ملغى',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  guardian: 'ولي أمر',
  student: 'طفل',
  member: 'مستخدم',
  instructor: 'مدرب',
  general_supervisor: 'مشرف',
  super_admin: 'مدير عام',
};

export const ENTITY_LABELS: Record<string, string> = {
  program_sessions: 'جلسة منهج',
  program_plans: 'خطة اشتراك',
  enrollments: 'اشتراك',
  user_profiles: 'مستخدم',
};

export const FIELD_LABELS: Record<string, string> = {
  status: 'الحالة',
  is_active: 'التفعيل',
  price_total: 'السعر الإجمالي',
  discount_amount: 'الخصم',
  instructor_id: 'المدرب',
  role: 'الدور',
  admin_role_id: 'الدور الإداري',
  suspended_at: 'الإيقاف',
  archived_at: 'الأرشفة',
};

export const SESSION_STATUS_LABELS: Record<string, string> = {
  unscheduled: 'غير مجدولة',
  pending: 'بانتظار التأكيد',
  scheduled: 'مجدولة',
  confirmed: 'مؤكدة',
  completed: 'مكتملة',
  missed_student: 'غاب الطفل',
  missed_instructor: 'غاب المدرب',
  cancelled: 'ملغاة',
};

/** دور الطرف في الجلسة (كما تسجّله القاعدة في الطلبات والبلاغات). */
export const ROLE_BY_PARTY: Record<string, string> = {
  guardian: 'ولي أمر',
  student: 'طفل',
  member: 'مستخدم',
  instructor: 'مدرب',
};

/** تصنيفات الأسئلة الشائعة (بلا Zod: يستوردها المتصفح في صفحة /faq). */
export const FAQ_CATEGORIES = [
  { id: 'general', label: 'عن المنصة والتدريب' },
  { id: 'sessions', label: 'الجلسات والتأجيل' },
  { id: 'privacy', label: 'الخصوصية وأمان الطفل' },
  { id: 'payment', label: 'الاشتراك وطرق الدفع' },
] as const;

/**
 * قوائم التنقل في لوحتي ولي الأمر والطالب: صفحات قصيرة مفصولة بدل صفحة طويلة واحدة.
 * عناصر الميزات المغلقة لا تظهر، وكل رابط يقابله صفحة تفرض دورها بنفسها (القائمة عرض فقط).
 */
export type DashNavItem = { href: string; label: string; badge?: number };

/** روابط الموقع العام من داخل أي لوحة: الطلب والمتابعة من الموقع مباشرة. */
export const SITE_LINKS: readonly DashNavItem[] = [
  { href: '/', label: 'الموقع' },
  { href: '/pricing', label: 'الباقات' },
  { href: '/workshops', label: 'الورش' },
];

/** الرابط نشط في صفحته أو صفحاتها الفرعية؛ جذر اللوحة لا ينشط إلا في صفحته تمامًا. */
export function isNavActive(pathname: string, href: string, root: string): boolean {
  if (href === root) return pathname === root;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export type GuardianNavOptions = {
  /** «مستخدم» راشد بمسار مستقل: ملفه ملفه، فلا أبناء ولا طلبات. */
  independent: boolean;
  messagesOpen: boolean;
  requestsOpen: boolean;
  pendingRequests: number;
};

export function guardianNavItems(o: GuardianNavOptions): DashNavItem[] {
  const items: DashNavItem[] = [
    { href: '/account', label: 'لوحتي' },
    { href: '/account/children', label: o.independent ? 'ملفي' : 'الأبناء' },
    { href: '/account/sessions', label: 'الجلسات' },
    { href: '/account/reports', label: 'التقارير' },
  ];
  if (o.messagesOpen) items.push({ href: '/account/messages', label: 'الرسائل' });
  items.push({ href: '/account/workshops', label: 'الورش' });
  if (o.requestsOpen && !o.independent) {
    items.push({
      href: '/account/requests',
      label: 'طلبات الأبناء',
      ...(o.pendingRequests > 0 ? { badge: o.pendingRequests } : {}),
    });
  }
  items.push({ href: '/account/privacy', label: 'الخصوصية' });
  return items;
}

export type StudentNavOptions = {
  coachMessagesOpen: boolean;
  /** ميزة الطلبات مفتوحة وللحساب ولي أمر يرسل إليه. */
  canRequest: boolean;
};

export function studentNavItems(o: StudentNavOptions): DashNavItem[] {
  const items: DashNavItem[] = [
    { href: '/student', label: 'لوحتي' },
    { href: '/student/progress', label: 'تقدّمي' },
  ];
  if (o.coachMessagesOpen) items.push({ href: '/student/message', label: 'رسالة المدرب' });
  if (o.canRequest) items.push({ href: '/student/requests', label: 'طلباتي' });
  items.push({ href: '/student/privacy', label: 'ما يراه ولي أمري' });
  return items;
}

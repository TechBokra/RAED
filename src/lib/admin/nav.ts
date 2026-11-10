import type { AdminPermission } from '@/lib/auth/roles';

/**
 * هيكل قائمة لوحة الإدارة: ثماني مجموعات بدل قائمة مسطّحة من ٣٤ رابطًا.
 * - `permission`: الصلاحية التي تفرضها الصفحة نفسها؛ من لا يملكها لا يرى الرابط (العرض فقط، والفرض في الصفحة والقاعدة).
 *   بلا `permission` = متاح لكل إداري (الصفحة تفرض الدور فقط).
 * - `badge`: عدّاد «يحتاج متابعة» يُحسب في `getAdminNavBadges`.
 * - اختبار `nav.test.ts` يضمن أن كل صفحة إدارية لها مكان هنا وأن الصلاحية هنا تطابق ما تفرضه الصفحة.
 */
export type AdminBadgeKey = 'incidents' | 'payments' | 'changes' | 'joinRequests' | 'dataRequests';

export type AdminNavItem = {
  href: string;
  label: string;
  /** سطر يشرح الصفحة في بطاقات النظرة العامة. */
  hint: string;
  permission?: AdminPermission;
  badge?: AdminBadgeKey;
};

export type AdminNavGroup = {
  id: string;
  label: string;
  items: readonly AdminNavItem[];
};

export const ADMIN_NAV_GROUPS: readonly AdminNavGroup[] = [
  {
    id: 'daily',
    label: 'المتابعة اليومية',
    items: [
      {
        href: '/admin/incidents',
        label: 'البلاغات',
        hint: 'بلاغات الجلسات وإحالتها لمتخصص',
        permission: 'canManageIncidents',
        badge: 'incidents',
      },
      {
        href: '/admin/enrollments',
        label: 'الاشتراكات والدفع',
        hint: 'تأكيد الدفعات وحالة كل اشتراك',
        permission: 'canConfirmPayments',
        badge: 'payments',
      },
      {
        href: '/admin/session-changes',
        label: 'طلبات تغيير المواعيد',
        hint: 'قبول أو رفض طلبات الأسر والمدربين',
        permission: 'canManageEnrollments',
        badge: 'changes',
      },
      {
        href: '/admin/join-requests',
        label: 'طلبات المدربين',
        hint: 'المتقدمون للانضمام كمدربين',
        permission: 'canManageInstructors',
        badge: 'joinRequests',
      },
      {
        href: '/admin/data-requests',
        label: 'طلبات البيانات',
        hint: 'طلبات الاطلاع والحذف من الأسر',
        permission: 'canManageUsers',
        badge: 'dataRequests',
      },
      {
        href: '/admin/intake',
        label: 'الجلسات التعريفية',
        hint: 'استبيان التعارف وربط الطفل بمدرب',
        permission: 'canManageUsers',
      },
    ],
  },
  {
    id: 'families',
    label: 'الأسر والطلاب',
    items: [
      {
        href: '/admin/users',
        label: 'المستخدمون',
        hint: 'الحسابات وتعليقها وأرشفتها',
        permission: 'canManageUsers',
      },
      {
        href: '/admin/students',
        label: 'الطلاب',
        hint: 'الأبناء المسجلون واشتراكاتهم',
        permission: 'canManageUsers',
      },
      {
        href: '/admin/members',
        label: 'المستخدمون 15–18',
        hint: 'حسابات المراهقين المرتبطة بأولياء أمورهم',
        permission: 'canManageUsers',
      },
      {
        href: '/admin/reports',
        label: 'التقارير الأسبوعية',
        hint: 'ما أُرسل للأسر وما تأخر',
        permission: 'canViewReports',
      },
    ],
  },
  {
    id: 'quality',
    label: 'المدربون والجودة',
    items: [
      {
        href: '/admin/instructors',
        label: 'المدربون',
        hint: 'مسار الاعتماد والتوافر والتعيين',
        permission: 'canManageInstructors',
      },
      {
        href: '/admin/quality',
        label: 'الجودة والتقييمات',
        hint: 'مراجعة الجلسات والغياب وطلبات التكييف',
        permission: 'canReviewQuality',
      },
      {
        href: '/admin/measurement',
        label: 'القياس',
        hint: 'بنود القياس والعتبات ومراجعة النتائج',
      },
    ],
  },
  {
    id: 'content',
    label: 'المنهج والمحتوى',
    items: [
      {
        href: '/admin/content',
        label: 'جاهزية المحتوى',
        hint: 'ما اكتمل وما ينقص قبل الفتح',
        permission: 'canManageContent',
      },
      {
        href: '/admin/curriculum',
        label: 'المنهج',
        hint: 'جلسات المنهج ومراجعتها واعتمادها',
        permission: 'canManageContent',
      },
      {
        href: '/admin/challenges',
        label: 'التحديات اليومية',
        hint: 'بنك التحديات ومراجعة المسودات',
        permission: 'canManageContent',
      },
      {
        href: '/admin/engagement',
        label: 'رحلة الأسبوع',
        hint: 'الهدف الأسبوعي والمستويات والنقاط وعبارات المرشد',
        permission: 'canManageContent',
      },
      {
        href: '/admin/offerings',
        label: 'الورش والاستشارات',
        hint: 'الكتالوج والمحاور والأسعار',
        permission: 'canManageContent',
      },
      {
        href: '/admin/badges',
        label: 'الشارات',
        hint: 'شارات الإنجاز وشروط منحها',
        permission: 'canManageContent',
      },
    ],
  },
  {
    id: 'site',
    label: 'الموقع والتسويق',
    items: [
      {
        href: '/admin/site',
        label: 'إدارة الموقع',
        hint: 'نصوص الصفحات العامة وأقسامها',
        permission: 'canManageContent',
      },
      {
        href: '/admin/site-texts',
        label: 'نصوص الموقع',
        hint: 'تحرير نصوص الصفحات والوثائق القانونية مع معاينة',
        permission: 'canManageContent',
      },
      {
        href: '/admin/images',
        label: 'صور الموقع',
        hint: 'رفع الصور واستبدالها',
        permission: 'canManageContent',
      },
      {
        href: '/admin/ads',
        label: 'الإعلانات',
        hint: 'إعلانات الموقع وتفعيلها',
        permission: 'canManageContent',
      },
      {
        href: '/admin/faq',
        label: 'الأسئلة الشائعة',
        hint: 'أسئلة الأسر وترتيبها',
        permission: 'canManageContent',
      },
    ],
  },
  {
    id: 'money',
    label: 'المال',
    items: [
      {
        href: '/admin/plans',
        label: 'الخطط والأسعار',
        hint: 'خطط الاشتراك وتفعيلها',
        permission: 'canManageContent',
      },
      {
        href: '/admin/finance',
        label: 'المال والأقساط',
        hint: 'نماذج التقسيط والمزوّد وأجور الفريق',
        permission: 'canManageSettings',
      },
      {
        href: '/admin/discounts',
        label: 'أكواد الخصم',
        hint: 'إنشاء الأكواد وفترات صلاحيتها',
        permission: 'canManageSettings',
      },
    ],
  },
  {
    id: 'compliance',
    label: 'الحماية والامتثال',
    items: [
      {
        href: '/admin/safeguarding',
        label: 'الحماية والخصوصية',
        hint: 'بروتوكول الإحالة وسرية المراهق',
        permission: 'canManageIncidents',
      },
      {
        href: '/admin/recordings',
        label: 'تسجيل الجلسات',
        hint: 'فتح التسجيل ومدة الحفظ والمشاهدات',
        permission: 'canManageIncidents',
      },
      {
        href: '/admin/messages',
        label: 'الرسائل',
        hint: 'مراقبة الرسائل المحجوبة بفلتر التواصل',
        permission: 'canViewReports',
      },
      {
        href: '/admin/activity',
        label: 'سجل القرارات',
        hint: 'من قرّر ماذا ومتى',
        permission: 'canViewReports',
      },
      {
        href: '/admin/data-map',
        label: 'خريطة البيانات',
        hint: 'أين تعيش كل بيانات المنصة',
        permission: 'canManageSettings',
      },
    ],
  },
  {
    id: 'system',
    label: 'الأداء والنظام',
    items: [
      {
        href: '/admin/content-import',
        label: 'التغذية بالملفات',
        hint: 'إضافة المحتوى وتعديله برفع ملف Excel',
        permission: 'canManageContent',
      },
      {
        href: '/admin/kpis',
        label: 'مؤشرات الأداء',
        hint: 'أرقام النمو والجودة والمال',
        permission: 'canViewReports',
      },
      {
        href: '/admin/roles',
        label: 'الأدوار الإدارية',
        hint: 'من يملك أي صلاحية',
        permission: 'canManageUsers',
      },
      {
        href: '/admin/settings',
        label: 'الإعدادات',
        hint: 'إعدادات المنصة العامة',
        permission: 'canManageSettings',
      },
    ],
  },
];

/** المجموعات بعد إخفاء ما لا يملك الإداري صلاحيته، وحذف المجموعات الفارغة. */
export function visibleNavGroups(
  can: (permission: AdminPermission) => boolean,
): readonly AdminNavGroup[] {
  return ADMIN_NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.permission || can(i.permission)),
  })).filter((g) => g.items.length > 0);
}

/** الرابط الأطول مطابقةً للمسار الحالي (لتمييز الصفحة النشطة، ومنها المجموعة المفتوحة). */
export function activeNavHref(pathname: string): string | null {
  let best: string | null = null;
  for (const g of ADMIN_NAV_GROUPS) {
    for (const i of g.items) {
      if (
        (pathname === i.href || pathname.startsWith(i.href + '/')) &&
        (!best || i.href.length > best.length)
      ) {
        best = i.href;
      }
    }
  }
  return best;
}

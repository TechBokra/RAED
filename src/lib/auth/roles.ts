import type { Database } from '@/types/supabase';

export type UserRole = Database['public']['Enums']['user_role'];

const ROLES = [
  'guardian',
  'student',
  'member',
  'instructor',
  'general_supervisor',
  'super_admin',
] as const;

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** الصفحة الرئيسية لكل دور بعد الدخول. */
export function homePathForRole(role: UserRole): string {
  switch (role) {
    case 'guardian':
      return '/account';
    case 'student':
      return '/student';
    case 'member':
      // يحوّله /member إلى /student بعد ربطه بولي أمر.
      return '/member';
    case 'instructor':
      return '/instructor';
    case 'general_supervisor':
    case 'super_admin':
      return '/admin';
  }
}

/** المسارات المحمية والدور المطلوب لكل بادئة. */
const PROTECTED_PREFIXES: ReadonlyArray<{ prefix: string; roles: readonly UserRole[] }> = [
  { prefix: '/account', roles: ['guardian'] },
  { prefix: '/student', roles: ['student', 'member'] },
  { prefix: '/member', roles: ['member'] },
  { prefix: '/instructor', roles: ['instructor'] },
  { prefix: '/admin', roles: ['general_supervisor', 'super_admin'] },
];

/** البادئات المحمية فقط (للـrobots وما يحتاج قائمتها دون الأدوار). */
export const PROTECTED_PATH_PREFIXES: readonly string[] = PROTECTED_PREFIXES.map((p) => p.prefix);

export function protectedPrefixFor(pathname: string) {
  return PROTECTED_PREFIXES.find(
    ({ prefix }) => pathname === prefix || pathname.startsWith(prefix + '/'),
  );
}

/** يمنع إعادة التوجيه المفتوحة: يقبل مسارًا داخليًا فقط. */
export function safeNextPath(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\'))
    return fallback;
  return next;
}

/** صلاحيات الإداريين (تطابق قيد admin_roles_permissions_allowed في القاعدة). */
export const ADMIN_PERMISSIONS = [
  'canManageUsers',
  'canManageInstructors',
  'canManageEnrollments',
  'canConfirmPayments',
  'canManageContent',
  'canReviewQuality',
  'canManageSettings',
  'canViewReports',
  'canManageIncidents',
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

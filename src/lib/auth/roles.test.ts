import { describe, expect, it } from 'vitest';

import { homePathForRole, isUserRole, protectedPrefixFor, safeNextPath } from './roles';

describe('homePathForRole', () => {
  it('لكل دور صفحة', () => {
    expect(homePathForRole('guardian')).toBe('/account');
    expect(homePathForRole('student')).toBe('/student');
    expect(homePathForRole('member')).toBe('/member');
    expect(homePathForRole('instructor')).toBe('/instructor');
    expect(homePathForRole('general_supervisor')).toBe('/admin');
    expect(homePathForRole('super_admin')).toBe('/admin');
  });
});

describe('isUserRole', () => {
  it('يقبل الأدوار المعروفة فقط', () => {
    expect(isUserRole('guardian')).toBe(true);
    expect(isUserRole('root')).toBe(false);
    expect(isUserRole(undefined)).toBe(false);
  });
});

describe('protectedPrefixFor', () => {
  it('يطابق المسار وفروعه لا البادئة النصية', () => {
    expect(protectedPrefixFor('/admin')?.prefix).toBe('/admin');
    expect(protectedPrefixFor('/admin/users')?.prefix).toBe('/admin');
    expect(protectedPrefixFor('/administrator')).toBeUndefined();
    expect(protectedPrefixFor('/faq')).toBeUndefined();
    expect(protectedPrefixFor('/member')?.roles).toEqual(['member']);
    expect(protectedPrefixFor('/student/progress')?.roles).toContain('member');
  });
});

describe('safeNextPath', () => {
  it('يقبل مسارًا داخليًا فقط', () => {
    expect(safeNextPath('/account/children', '/')).toBe('/account/children');
  });
  it('يرفض الروابط الخارجية والتفافات', () => {
    for (const bad of [
      'https://evil.com',
      '//evil.com',
      '/\\evil.com',
      'javascript:alert(1)',
      '',
      null,
      undefined,
    ]) {
      expect(safeNextPath(bad, '/fallback')).toBe('/fallback');
    }
  });
});

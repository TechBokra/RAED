import { describe, expect, it } from 'vitest';

import { adminRoleSchema, createChildSchema, createUserSchema } from './user-schemas';

const id = '11111111-1111-4111-8111-111111111111';

describe('createUserSchema', () => {
  it('يطبّع البريد ويقبل مدربًا', () => {
    const r = createUserSchema.safeParse({
      fullName: 'سارة أحمد',
      email: ' Sara@Example.com ',
      role: 'instructor',
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe('sara@example.com');
  });
  it('المشرف يتطلب دورًا إداريًا', () => {
    expect(
      createUserSchema.safeParse({ fullName: 'علي', email: 'a@b.co', role: 'general_supervisor' })
        .success,
    ).toBe(false);
    expect(
      createUserSchema.safeParse({
        fullName: 'علي',
        email: 'a@b.co',
        role: 'general_supervisor',
        adminRoleId: id,
      }).success,
    ).toBe(true);
  });
  it('يرفض دور student (يُنشأ عبر ملف الطفل لا من هنا) ودورًا مجهولًا', () => {
    expect(
      createUserSchema.safeParse({ fullName: 'علي', email: 'a@b.co', role: 'student' }).success,
    ).toBe(false);
    expect(
      createUserSchema.safeParse({ fullName: 'علي', email: 'a@b.co', role: 'root' }).success,
    ).toBe(false);
  });
});

describe('createChildSchema / adminRoleSchema', () => {
  it('طفل صالح', () => {
    expect(
      createChildSchema.safeParse({ guardianId: id, fullName: 'يوسف', birthDate: '2018-05-01' })
        .success,
    ).toBe(true);
    expect(
      createChildSchema.safeParse({ guardianId: id, fullName: 'يوسف', birthDate: '01/05/2018' })
        .success,
    ).toBe(false);
  });
  it('الدور الإداري يقبل صلاحيات معروفة فقط وواحدة على الأقل', () => {
    expect(
      adminRoleSchema.safeParse({ name: 'محتوى', permissions: ['canManageContent'] }).success,
    ).toBe(true);
    expect(adminRoleSchema.safeParse({ name: 'محتوى', permissions: [] }).success).toBe(false);
    expect(
      adminRoleSchema.safeParse({ name: 'محتوى', permissions: ['canDoAnything'] }).success,
    ).toBe(false);
  });
});

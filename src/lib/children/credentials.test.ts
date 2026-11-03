import { describe, expect, it } from 'vitest';

import {
  generatePassword,
  generateUsername,
  loginIdentifierToEmail,
  STUDENT_EMAIL_DOMAIN,
  studentEmail,
} from './credentials';

describe('generateUsername / generatePassword', () => {
  it('اسم الدخول بصيغة raed-xxxxxx من أحرف واضحة', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(generateUsername()).toMatch(/^raed-[abcdefghjkmnpqrstuvwxyz23456789]{6}$/);
    }
  });
  it('السر 12 حرفًا بلا أحرف ملتبسة', () => {
    for (let i = 0; i < 50; i += 1) {
      const p = generatePassword();
      expect(p).toHaveLength(12);
      expect(p).not.toMatch(/[0OIl1]/);
    }
  });
  it('يستخدم المولّد المُمرَّر (حتمي في الاختبار)', () => {
    expect(generateUsername(() => 0)).toBe('raed-aaaaaa');
  });
  it('قيمتان متتاليتان مختلفتان غالبًا', () => {
    expect(generatePassword()).not.toBe(generatePassword());
  });
});

describe('loginIdentifierToEmail', () => {
  it('البريد يبقى كما هو (صغيرًا)', () => {
    expect(loginIdentifierToEmail(' Mona@Example.com ')).toBe('mona@example.com');
  });
  it('اسم الدخول يتحول لبريد الطفل الاصطناعي', () => {
    expect(loginIdentifierToEmail('Raed-ab12cd')).toBe(`raed-ab12cd@${STUDENT_EMAIL_DOMAIN}`);
    expect(studentEmail('raed-ab12cd')).toBe(`raed-ab12cd@${STUDENT_EMAIL_DOMAIN}`);
  });
});

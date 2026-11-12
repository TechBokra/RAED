import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { CHARTER_CLAUSES, CHARTER_VERSION, isCharterCurrent, safeguardingReady } from './charter';

describe('ميثاق المدرب', () => {
  it('رقم النسخة في الشيفرة يطابق القاعدة', () => {
    const dir = join(process.cwd(), 'supabase/migrations');
    // آخر ترحيل يعيد تعريف الدالة هو المرجع (يرتَّب بالاسم = بالتاريخ).
    const latest = readdirSync(dir)
      .filter((f) => f.endsWith('.sql'))
      .sort()
      .map((f) => readFileSync(join(dir, f), 'utf8'))
      .filter((sql) => /function public\.current_charter_version\(\)/i.test(sql))
      .at(-1);
    expect(latest).toContain(`select '${CHARTER_VERSION}'::text`);
  });

  it('يغطي الحدود المهنية المعتمدة', () => {
    const all = CHARTER_CLAUSES.map((c) => c.text).join(' ');
    expect(all).toContain('خارج منصة رائد');
    expect(all).toContain('هدايا');
    expect(all).toContain('أسجّل');
    expect(all).toContain('على انفراد');
    expect(all).toContain('بلاغ');
    expect(all).toContain('حضور ولي الأمر');
    expect(all).toContain('مشرفي الجودة');
  });

  it('الجاهزية تتطلب النسخة الحالية والوحدة معًا', () => {
    const base = { signedVersion: CHARTER_VERSION, signedAt: 'x', moduleCompletedAt: 'y' };
    expect(safeguardingReady(base)).toBe(true);
    expect(safeguardingReady({ ...base, moduleCompletedAt: null })).toBe(false);
    expect(safeguardingReady({ ...base, signedVersion: '0.9' })).toBe(false);
    expect(safeguardingReady({ ...base, signedVersion: null, signedAt: null })).toBe(false);
    expect(isCharterCurrent({ signedVersion: '0.9' })).toBe(false);
  });
});

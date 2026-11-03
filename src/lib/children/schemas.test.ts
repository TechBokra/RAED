import { describe, expect, it } from 'vitest';

import { addChildSchema } from './schemas';

function yearsAgo(n: number, dayOffset = 0): string {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - n);
  d.setUTCDate(d.getUTCDate() + dayOffset);
  return d.toISOString().slice(0, 10);
}

describe('addChildSchema', () => {
  it('يقبل طفلًا في عمر 8', () => {
    expect(
      addChildSchema.safeParse({ fullName: ' يوسف ', birthDate: yearsAgo(8, -30) }).success,
    ).toBe(true);
  });
  it('يرفض أقل من 6 وأكثر من 18', () => {
    expect(addChildSchema.safeParse({ fullName: 'علي', birthDate: yearsAgo(4) }).success).toBe(
      false,
    );
    expect(addChildSchema.safeParse({ fullName: 'علي', birthDate: yearsAgo(20) }).success).toBe(
      false,
    );
  });
  it('يرفض تاريخًا مستقبليًا ونصًا فارغًا، ويحدد الحقل', () => {
    const r = addChildSchema.safeParse({ fullName: 'علي', birthDate: '2999-01-01' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.path[0]).toBe('birthDate');
    expect(addChildSchema.safeParse({ fullName: ' ', birthDate: yearsAgo(8) }).success).toBe(false);
  });
  it('الجنس اختياري ويقبل قيمتين فقط', () => {
    expect(
      addChildSchema.safeParse({ fullName: 'علي', birthDate: yearsAgo(8, -30), gender: 'male' })
        .success,
    ).toBe(true);
    expect(
      addChildSchema.safeParse({ fullName: 'علي', birthDate: yearsAgo(8, -30), gender: 'other' })
        .success,
    ).toBe(false);
  });
});

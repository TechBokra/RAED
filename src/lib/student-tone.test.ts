import { describe, expect, it } from 'vitest';

import { studentTone } from './student-tone';

describe('studentTone', () => {
  it('6–9 فقط ثيم الطفل', () => {
    expect(studentTone('6-9')).toBe('kid');
  });

  it('من 10 سنوات ثيم أهدأ', () => {
    expect(studentTone('10-12')).toBe('teen');
    expect(studentTone('13-15')).toBe('teen');
    expect(studentTone('16-18')).toBe('teen');
  });

  it('فئة غير معروفة تأخذ الأهدأ لا الأكثر طفولية', () => {
    expect(studentTone(null)).toBe('teen');
  });
});

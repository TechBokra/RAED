import { describe, expect, it } from 'vitest';

import { consentsComplete } from './consent';

describe('consentsComplete', () => {
  it('يتطلب البنود الأربعة', () => {
    expect(consentsComplete(['terms', 'privacy', 'child_protection'])).toBe(false);
    expect(consentsComplete(['terms', 'privacy', 'child_protection', 'guardian_authority'])).toBe(
      true,
    );
    expect(consentsComplete([])).toBe(false);
  });
});

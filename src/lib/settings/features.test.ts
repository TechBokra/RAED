import { describe, expect, it } from 'vitest';

import {
  defaultFeatureFlags,
  FEATURE_CLOSED_MESSAGES,
  FEATURE_FLAGS,
  featureFlagsFromForm,
  FEATURES_KEY,
  parseFeatureFlags,
} from './features';

describe('parseFeatureFlags', () => {
  it('بلا صفوف: الافتراضي لكل مفتاح', () => {
    expect(parseFeatureFlags([])).toEqual(defaultFeatureFlags());
  });
  it('يقرأ القيم المنطقية ويتجاهل المجهول والفاسد', () => {
    const f = parseFeatureFlags([
      { key: FEATURES_KEY, value: { 'signup.open': false, 'enrollment.open': 'no', ghost: true } },
    ]);
    expect(f['signup.open']).toBe(false);
    expect(f['enrollment.open']).toBe(true);
    expect('ghost' in f).toBe(false);
  });
  it('قيمة غير كائن ترجع للافتراضي', () => {
    expect(parseFeatureFlags([{ key: FEATURES_KEY, value: 'x' }])).toEqual(defaultFeatureFlags());
    expect(parseFeatureFlags([{ key: FEATURES_KEY, value: null }])).toEqual(defaultFeatureFlags());
  });
});

describe('featureFlagsFromForm', () => {
  it('غير المحدّد يُغلق', () => {
    const f = featureFlagsFromForm((k) => k === 'enrollment.open');
    expect(f['enrollment.open']).toBe(true);
    expect(f['signup.open']).toBe(false);
  });
});

describe('السجل', () => {
  it('لكل مفتاح رسالة إغلاق ومفاتيح فريدة', () => {
    const keys = FEATURE_FLAGS.map((f) => f.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(FEATURE_CLOSED_MESSAGES[k].length).toBeGreaterThan(10);
  });
});

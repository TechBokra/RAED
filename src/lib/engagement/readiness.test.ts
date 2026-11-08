import { describe, expect, it } from 'vitest';

import { buildReadiness, type ReadinessInput } from './readiness';

const ready: ReadinessInput = {
  policiesApproved: true,
  sensitivePublished: 0,
  activePhraseContexts: ['welcome', 'done'],
  requiredPhraseContexts: ['welcome', 'done'],
};

const level = (r: ReturnType<typeof buildReadiness>, id: string) =>
  r.items.find((i) => i.id === id)?.level;

describe('buildReadiness', () => {
  it('كل شيء جاهز: لا موانع، وبند المراجعة اليدوية يبقى تنبيهًا معلوماتيًا', () => {
    const r = buildReadiness(ready);
    expect(r.blockers).toBe(0);
    expect(level(r, 'manual_1618')).toBe('info');
  });

  it('سياسات غير معتمدة مانع', () => {
    const r = buildReadiness({ ...ready, policiesApproved: false });
    expect(level(r, 'policies')).toBe('warn');
    expect(r.blockers).toBe(1);
  });

  it('تحديات حساسة منشورة مانع ويذكر العدد ويربط بصفحة التحديات', () => {
    const r = buildReadiness({ ...ready, sensitivePublished: 37 });
    const item = r.items.find((i) => i.id === 'sensitive');
    expect(item?.level).toBe('warn');
    expect(item?.detail).toContain('37');
    expect(item?.href).toBe('/admin/challenges');
  });

  it('سياق بلا عبارة مفعّلة مانع ويذكر عدد السياقات الناقصة', () => {
    const r = buildReadiness({ ...ready, activePhraseContexts: ['welcome'] });
    expect(level(r, 'phrases')).toBe('warn');
    expect(r.items.find((i) => i.id === 'phrases')?.detail).toContain('(1)');
  });

  it('الموانع تتراكم', () => {
    const r = buildReadiness({
      policiesApproved: false,
      sensitivePublished: 5,
      activePhraseContexts: [],
      requiredPhraseContexts: ['welcome'],
    });
    expect(r.blockers).toBe(3);
  });
});

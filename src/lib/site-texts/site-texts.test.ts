import { describe, expect, it } from 'vitest';

import { pageTextsKind } from '@/lib/content-import/kinds/pagetexts';
import { LEGAL_DOCS, LEGAL_ORDER } from '@/lib/legal';

import { blocksToText, textToBlocks } from './blocks';
import { MARKETING_SLOTS } from './marketing';
import { applyLegalTexts, DEFAULT_TEXTS, fillTokens, makeTexts } from './resolve';
import { slotByKey, TEXT_SLOTS } from './slots';

describe('سجل مواضع النصوص', () => {
  it('المفاتيح فريدة وتوافق قيد القاعدة', () => {
    const keys = TEXT_SLOTS.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(k, k).toMatch(/^[a-z0-9][a-z0-9.-]{1,118}$/);
  });

  it('كل نص افتراضي ضمن حده ويمرّ من محلل النوع كما هو', () => {
    for (const slot of TEXT_SLOTS) {
      expect(slot.text.length, slot.key).toBeLessThanOrEqual(slot.max);
      const res = pageTextsKind.parse({ key: slot.key, text: slot.text, active: '' });
      expect(res.ok, `${slot.key}: ${JSON.stringify(res.ok ? '' : res.errors)}`).toBe(true);
    }
  });

  it('تغطي الوثائق القانونية الأربع بكل أقسامها', () => {
    for (const slug of LEGAL_ORDER) {
      const doc = LEGAL_DOCS[slug];
      expect(slotByKey(`legal.${slug}.title`)?.text).toBe(doc.title);
      for (const s of doc.sections) {
        expect(slotByKey(`legal.${slug}.${s.id}.heading`)?.text).toBe(s.heading);
        expect(slotByKey(`legal.${slug}.${s.id}.body`)).toBeDefined();
      }
    }
  });

  it('كتل الوثيقة ⇄ النص تعود كما كانت لكل قسم (لا قائمتان متجاورتان)', () => {
    for (const slug of LEGAL_ORDER)
      for (const s of LEGAL_DOCS[slug].sections)
        expect(textToBlocks(blocksToText(s.body)), `${slug}/${s.id}`).toEqual([...s.body]);
  });
});

describe('تطبيق النصوص المعدَّلة', () => {
  it('الدالة تعيد المعدَّل المنشور وإلا الافتراضي', () => {
    const t = makeTexts(new Map([['home.cta.title', 'عنوان جديد']]));
    expect(t('home.cta.title')).toBe('عنوان جديد');
    expect(t('home.cta.text')).toBe(DEFAULT_TEXTS('home.cta.text'));
    expect(MARKETING_SLOTS.every((s) => DEFAULT_TEXTS(s.key) === s.text)).toBe(true);
  });

  it('الوثيقة القانونية تتبدّل عناوينها ونصوصها المعدَّلة فقط', () => {
    const doc = LEGAL_DOCS.privacy;
    const first = doc.sections[0];
    if (!first) throw new Error('no section');
    const out = applyLegalTexts(
      doc,
      new Map([
        ['legal.privacy.title', 'عنوان معدَّل'],
        [`legal.privacy.${first.id}.body`, 'فقرة أولى\n• بند ١\n• بند ٢\nفقرة أخيرة'],
      ]),
    );
    expect(out.title).toBe('عنوان معدَّل');
    expect(out.summary).toBe(doc.summary);
    expect(out.sections[0]?.heading).toBe(first.heading);
    expect(out.sections[0]?.body).toEqual(['فقرة أولى', ['بند ١', 'بند ٢'], 'فقرة أخيرة']);
    expect(out.sections[1]).toEqual(doc.sections[1]);
  });

  it('يستبدل الرموز المعرَّفة ويترك المجهولة', () => {
    expect(fillTokens('السعر {{price}} و{{x}}', { price: '١٠ ج' })).toBe('السعر ١٠ ج و{{x}}');
  });
});

describe('نوع «نصوص الصفحات»', () => {
  const ok = (cells: Record<string, string>) => pageTextsKind.parse(cells);

  it('يرفض موضعًا مجهولًا وفراغ النص', () => {
    expect(ok({ key: 'home.nope', text: 'س', active: '' }).ok).toBe(false);
    expect(ok({ key: 'home.cta.title', text: '', active: '' }).ok).toBe(false);
  });

  it('يرفض سطرين في موضع من سطر واحد، ويقبلهما في نص قسم قانوني', () => {
    expect(ok({ key: 'home.cta.title', text: 'سطر\nسطر', active: '' }).ok).toBe(false);
    const sec = LEGAL_DOCS.privacy.sections[0];
    if (!sec) throw new Error('no section');
    expect(ok({ key: `legal.privacy.${sec.id}.body`, text: 'أ\n• ب', active: '' }).ok).toBe(true);
  });

  it('يرفض رمزًا غير معروف ويقبل رموز السياسات في الوثائق القانونية', () => {
    expect(ok({ key: 'home.cta.title', text: 'مرحبًا {{who}}', active: '' }).ok).toBe(false);
    expect(ok({ key: 'legal.refund.title', text: 'خلال {{refundFullDays}}', active: '' }).ok).toBe(
      true,
    );
    expect(ok({ key: 'legal.refund.title', text: 'خلال {{nope}}', active: '' }).ok).toBe(false);
  });

  it('يحترم الحد الأقصى للطول', () => {
    expect(ok({ key: 'home.cta.title', text: 'ا'.repeat(601), active: '' }).ok).toBe(false);
  });
});

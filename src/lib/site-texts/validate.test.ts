import { describe, expect, it } from 'vitest';

import { slotByKey, TEXT_SLOTS, type TextSlot } from './slots';
import { checkTokens, normalizeText, textProblem } from './validate';

const single = TEXT_SLOTS.find((s) => !s.multiline && s.tokens.length === 0) as TextSlot;
const multi = TEXT_SLOTS.find((s) => s.multiline) as TextSlot;
const withTokens = TEXT_SLOTS.find((s) => s.tokens.length > 0) as TextSlot;

describe('تحقق نصوص الموقع', () => {
  it('السجل فيه موضع سطر واحد وآخر متعدد وآخر برموز', () => {
    expect(single).toBeDefined();
    expect(multi).toBeDefined();
    expect(withTokens).toBeDefined();
  });

  it('السطر الواحد: يوحّد الفراغ ويقصّ، والمتعدد يحفظ الأسطر', () => {
    expect(normalizeText(single, '  أهلًا \n  بكم   هنا ')).toBe('أهلًا بكم هنا');
    expect(normalizeText(multi, 'سطر أول  \r\nسطر ثانٍ \n\n')).toBe('سطر أول\nسطر ثانٍ');
  });

  it('يرفض الفارغ والأطول من الحد وسطرين في موضع السطر الواحد', () => {
    expect(textProblem(single, '')).toBe('اكتب نصًّا');
    expect(textProblem(single, 'ا'.repeat(single.max + 1))).toContain('الحد الأقصى');
    expect(textProblem(single, 'أ\nب')).toBe('سطر واحد فقط في هذا الموضع');
    expect(textProblem(single, 'نص سليم')).toBeNull();
  });

  it('يرفض الرموز غير المعروفة ويقبل المسموح منها', () => {
    const ok = `قبل {{${withTokens.tokens[0]}}} بعد`;
    expect(checkTokens(withTokens, ok)).toBeNull();
    expect(checkTokens(withTokens, 'قبل {{مجهول}} بعد'.replace('مجهول', 'zzz'))).toBe(
      'رمز غير معروف: {{zzz}}',
    );
    expect(checkTokens(single, '{{refundFullDays}}')).toContain('{{refundFullDays}}');
  });

  it('كل مفتاح معروف يُعاد من slotByKey', () => {
    for (const s of TEXT_SLOTS) expect(slotByKey(s.key)).toBe(s);
  });
});

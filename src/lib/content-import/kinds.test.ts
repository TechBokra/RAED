import { describe, expect, it } from 'vitest';

import type { Cells } from './cells';
import { decodeChallenge, encodeChallenge } from './kinds/curriculum';
import { kindById, KINDS } from './registry';

const kind = (id: string) => {
  const k = kindById(id);
  if (!k) throw new Error(`no kind ${id}`);
  return k;
};

const mcq: Cells = {
  program: 'all-10-12',
  position: '5',
  type: 'اختيار من متعدد',
  difficulty: '2',
  prompt: 'ماذا تفعل عند الغضب؟',
  opt1: 'أصرخ',
  opt2: 'أتنفس بعمق',
  opt3: 'أرمي الأشياء',
  correct: 'ب',
  explanation: 'التنفس يهدّئ.',
};

describe('أنواع المحتوى: التحليل', () => {
  it('كل ورقة باسم فريد ≤ 31 حرفًا بلا محارف ممنوعة، وكل عمود بمفتاح وعنوان فريدين', () => {
    const sheets = KINDS.map((k) => k.sheet);
    expect(new Set(sheets).size).toBe(sheets.length);
    for (const k of KINDS) {
      expect(k.sheet.length).toBeLessThanOrEqual(31);
      expect(k.sheet).not.toMatch(/[[\]:*?/\\]/);
      expect(new Set(k.columns.map((c) => c.key)).size).toBe(k.columns.length);
      expect(new Set(k.columns.map((c) => c.label)).size).toBe(k.columns.length);
      for (const c of k.columns) expect(c.values?.join(',').length ?? 0).toBeLessThan(2000);
    }
  });

  it('تحدٍّ اختياري صحيح', () => {
    const r = kind('challenges').parse(mcq);
    expect(r.ok).toBe(true);
    if (r.ok)
      expect(r.value).toMatchObject({
        type: 'mcq',
        correct: 1,
        difficulty: 2,
        options: ['أصرخ', 'أتنفس بعمق', 'أرمي الأشياء'],
      });
  });

  it('أخطاء التحدي تُجمع بأسماء الأعمدة', () => {
    const bad = kind('challenges').parse({ ...mcq, correct: 'ه', opt2: '', opt3: 'ج' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors.map((e) => e.column)).toContain('الخيار أ');
    const noCorrect = kind('challenges').parse({ ...mcq, correct: '' });
    expect(noCorrect.ok).toBe(false);
    const dup = kind('challenges').parse({ ...mcq, opt3: 'أصرخ' });
    expect(dup.ok).toBe(false);
  });

  it('صح وخطأ: بلا خيارات، والإجابة صح أو خطأ', () => {
    const base = { program: 'p-1', position: '1', type: 'صح أو خطأ', prompt: 'الصدق جميل' };
    const ok = kind('challenges').parse({ ...base, correct: 'خطأ' });
    expect(ok.ok && ok.value).toMatchObject({ options: ['صح', 'خطأ'], correct: 1 });
    expect(kind('challenges').parse({ ...base, correct: 'ب' }).ok).toBe(false);
    expect(kind('challenges').parse({ ...base, correct: 'صح', opt1: 'س' }).ok).toBe(false);
  });

  it('الترتيب: خطوتان على الأقل وبلا إجابة صريحة', () => {
    const base = {
      program: 'p-1',
      position: '1',
      type: 'ترتيب خطوات',
      prompt: 'رتّب خطوات الوضوء',
    };
    expect(
      kind('challenges').parse({ ...base, opt1: 'أنوي', opt2: 'أغسل يديّ', opt3: 'أغسل وجهي' }).ok,
    ).toBe(true);
    expect(kind('challenges').parse({ ...base, opt1: 'أنوي' }).ok).toBe(false);
    expect(kind('challenges').parse({ ...base, opt1: 'أ', opt2: 'ب', correct: 'أ' }).ok).toBe(
      false,
    );
  });

  it('الأرقام العربية في رقم الجلسة والحرف اللاتيني للإجابة مقبولان', () => {
    const r = kind('challenges').parse({ ...mcq, position: '٥', correct: 'B' });
    expect(r.ok && r.value).toMatchObject({ position: 5, correct: 1 });
  });

  it('الموسم يتحقق بقواعد النموذج (≤ 120 يومًا، نهاية بعد البداية)', () => {
    const base = { name: 'موسم', startsOn: '2027-03-01', endsOn: '2027-03-30' };
    expect(kind('seasons').parse(base).ok).toBe(true);
    expect(kind('seasons').parse({ ...base, endsOn: '2027-02-01' }).ok).toBe(false);
    expect(kind('seasons').parse({ ...base, endsOn: '2027-09-30' }).ok).toBe(false);
  });

  it('الشارة: المحور للقواعد المحورية والموسم للموسمية، والرمز لاتيني', () => {
    const base = {
      code: 'streak_4',
      name: 'مثابر',
      ruleType: 'سلسلة إجابات صحيحة متتالية',
      count: '4',
    };
    expect(kind('badges').parse(base).ok).toBe(true);
    expect(kind('badges').parse({ ...base, code: 'شارة' }).ok).toBe(false);
    expect(kind('badges').parse({ ...base, ruleType: 'إتمام تحديات في محور معيّن' }).ok).toBe(
      false,
    );
    expect(
      kind('badges').parse({ ...base, ruleType: 'إتمام تحديات في محور معيّن', domain: 'ديني' }).ok,
    ).toBe(true);
    expect(kind('badges').parse({ ...base, ruleType: 'إتمام أنشطة خلال موسم' }).ok).toBe(false);
  });

  it('الورشة تحتاج فئة عمرية، والعمران معًا، والنشر يحتاج هدفًا أو وصفًا', () => {
    const base = { slug: 'anger-workshop', kind: 'ورشة', title: 'ورشة الغضب', source: 'ملف' };
    expect(kind('offerings').parse(base).ok).toBe(false);
    expect(kind('offerings').parse({ ...base, ageMin: '8', ageMax: '12' }).ok).toBe(true);
    expect(kind('offerings').parse({ ...base, ageMin: '8' }).ok).toBe(false);
    expect(kind('offerings').parse({ ...base, ageMin: '12', ageMax: '8' }).ok).toBe(false);
    expect(kind('offerings').parse({ ...base, ageMin: '8', ageMax: '12', active: 'نعم' }).ok).toBe(
      false,
    );
    expect(
      kind('offerings').parse({ ...base, ageMin: '8', ageMax: '12', active: 'نعم', goal: 'هدف' })
        .ok,
    ).toBe(true);
  });

  it('السؤال الشائع: تصنيف عربي، ونقاط في أسطر، والرابط المختصر اختياري', () => {
    const r = kind('faq').parse({
      category: 'الدفع',
      question: 'كيف أدفع؟',
      answer: 'تحويل يدوي.',
      points: 'خطوة 1\nخطوة 2',
    });
    expect(r.ok && r.value).toMatchObject({
      category: 'payment',
      points: ['خطوة 1', 'خطوة 2'],
      slug: null,
    });
    expect(
      kind('faq').parse({ category: 'غير', question: 'كيف أدفع؟', answer: 'تحويل يدوي.' }).ok,
    ).toBe(false);
  });

  it('كل نوع: التحليل ثم toCells ثم التحليل يعيد القيمة نفسها (استقرار الذهاب والإياب)', () => {
    const samples: Record<string, Cells> = {
      sessions: {
        program: 'all-10-12',
        position: '3',
        domain: 'اجتماعي',
        title: 'أصغي',
        mainGoal: 'أتعلم الإصغاء',
        subGoals: 'أ\nب',
        coreActivity: 'لعبة',
        appliedChallenge: 'جرّب',
      },
      challenges: mcq,
      missions: { program: 'all-10-12', position: '3', kind: 'مهمة', body: 'جرّب الإصغاء اليوم' },
      phrases: { context: 'ترحيب', band: '10-12', body: 'أهلًا بك', active: 'نعم' },
      seasons: {
        name: 'رمضان',
        startsOn: '2027-03-01',
        endsOn: '2027-03-30',
        message: 'موسم خير',
        active: 'لا',
      },
      badges: {
        code: 'streak_4',
        name: 'مثابر',
        description: 'وصف',
        ruleType: 'إتمام أنشطة خلال موسم',
        season: 'رمضان',
        count: '3',
        active: 'نعم',
      },
      faq: {
        slug: 'how-to-pay',
        category: 'عام',
        question: 'كيف أدفع؟',
        answer: 'تحويل يدوي.',
        points: 'أ',
        sortOrder: '3',
        active: 'نعم',
      },
      pagetexts: {
        key: 'home.cta.title',
        text: 'جاهز لتبدأ؟',
        active: 'نعم',
      },
      offerings: {
        slug: 'anger-workshop',
        kind: 'ورشة',
        title: 'ورشة',
        ageMin: '8',
        ageMax: '12',
        goal: 'هدف',
        topics: 'أ\nب',
        source: 'ملف',
        active: 'لا',
      },
    };
    expect(Object.keys(samples).sort()).toEqual(KINDS.map((k) => k.id).sort());
    for (const k of KINDS) {
      const first = k.parse(samples[k.id] as Cells);
      expect(first.ok, k.id).toBe(true);
      if (!first.ok) continue;
      const cells = k.toCells(first.value as never);
      const again = k.parse(cells);
      expect(again.ok, k.id).toBe(true);
      if (again.ok) expect(again.value, k.id).toEqual(first.value);
    }
  });
});

describe('ترميز التحدي في القاعدة', () => {
  it('اختياري: معرّفات a.. والإجابة choice', () => {
    expect(encodeChallenge({ type: 'mcq', options: ['س', 'ص'], correct: 1 })).toEqual({
      options: [
        { id: 'a', label: 'س' },
        { id: 'b', label: 'ص' },
      ],
      correct: { choice: 'b' },
    });
  });

  it('الترتيب: الخيارات المخزَّنة مدوَّرة فلا يرى الطفل الترتيب الصحيح جاهزًا، والفك يعيد الأصل', () => {
    const steps = ['أنوي', 'أغسل يديّ', 'أغسل وجهي'];
    const enc = encodeChallenge({ type: 'sequence', options: steps, correct: null });
    expect(enc.options.map((o) => o.label)).not.toEqual(steps);
    expect(enc.correct).toEqual({ order: ['a', 'b', 'c'] });
    const dec = decodeChallenge({
      id: 'x',
      program: 'p',
      position: 1,
      type: 'sequence',
      difficulty: 1,
      prompt: 'ب',
      options: enc.options,
      correct: enc.correct,
      explanation: null,
    });
    expect(dec?.options).toEqual(steps);
  });

  it('فك بنية غير مدعومة يعيد null', () => {
    expect(
      decodeChallenge({
        id: 'x',
        program: 'p',
        position: 1,
        type: 'mcq',
        difficulty: 1,
        prompt: 'ب',
        options: 'x',
        correct: {},
        explanation: null,
      }),
    ).toBeNull();
    expect(
      decodeChallenge({
        id: 'x',
        program: 'p',
        position: 1,
        type: 'mcq',
        difficulty: 1,
        prompt: 'ب',
        options: [{ id: 'a', label: 'س' }],
        correct: { choice: 'z' },
        explanation: null,
      }),
    ).toBeNull();
  });
});

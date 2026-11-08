import { describe, expect, it } from 'vitest';

import { parseAnswerForm } from './answer';

const form = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

describe('parseAnswerForm', () => {
  it('اختيار واحد', () => {
    expect(parseAnswerForm(form({ choice: ' b ' }))).toEqual({ kind: 'choice', choice: 'b' });
    expect(parseAnswerForm(form({}))).toBeNull();
    expect(parseAnswerForm(form({ choice: '' }))).toBeNull();
    expect(parseAnswerForm(form({ choice: 'x'.repeat(21) }))).toBeNull();
  });

  it('ترتيب: يُبنى بحسب الموضع لا بحسب ترتيب الحقول', () => {
    expect(parseAnswerForm(form({ pos_a: '3', pos_b: '1', pos_c: '2' }))).toEqual({
      kind: 'sequence',
      order: ['b', 'c', 'a'],
    });
  });

  it('ترتيب ناقص أو مكرر أو خارج المدى يُرفض', () => {
    expect(parseAnswerForm(form({ pos_a: '1', pos_b: '1' }))).toBeNull();
    expect(parseAnswerForm(form({ pos_a: '1', pos_b: '3' }))).toBeNull();
    expect(parseAnswerForm(form({ pos_a: '0', pos_b: '1' }))).toBeNull();
    expect(parseAnswerForm(form({ pos_a: '1' }))).toBeNull();
    expect(parseAnswerForm(form({ pos_a: 'x', pos_b: '2' }))).toBeNull();
    expect(parseAnswerForm(form({ pos_a: '', pos_b: '2' }))).toBeNull();
    expect(parseAnswerForm(form({ 'pos_a b': '1', pos_c: '2' }))).toBeNull();
  });

  it('أكثر من ثماني خطوات يُرفض', () => {
    const nine = Object.fromEntries(
      Array.from({ length: 9 }, (_, i) => [`pos_s${i}`, String(i + 1)]),
    );
    expect(parseAnswerForm(form(nine))).toBeNull();
    const eight = Object.fromEntries(
      Array.from({ length: 8 }, (_, i) => [`pos_s${i}`, String(i + 1)]),
    );
    expect(parseAnswerForm(form(eight))?.kind).toBe('sequence');
  });

  it('الترتيب يتغلب على أي choice مرسل معه', () => {
    expect(parseAnswerForm(form({ choice: 'a', pos_a: '2', pos_b: '1' }))?.kind).toBe('sequence');
  });
});

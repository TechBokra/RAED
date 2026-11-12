/**
 * حارس تباين الألوان لأزواج الأزرار (WCAG 2.2 AA: 4.5:1 للنص الصغير).
 * يقرأ الألوان من `globals.css` نفسه فلا يتقادم، ويفشل إن غُيّر لون رمزي فكسر التباين.
 * الخلفية: الأبيض على البرتقالي #e8892b تباينه 2.61:1 فلا يصلح لنص الأزرار.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');

function token(name: string): string {
  const m = new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
  if (!m?.[1]) throw new Error(`token not found: ${name}`);
  return m[1];
}

function channel(c: number): number {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = (i: number) => channel(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16));
  return 0.2126 * n(0) + 0.7152 * n(1) + 0.0722 * n(2);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const WHITE = '#ffffff';

describe('تباين ألوان الأزرار', () => {
  it('أساسي: أخضر داكن على برتقالي ≥ 4.5', () => {
    expect(contrast(token('raed-green'), token('raed-orange'))).toBeGreaterThanOrEqual(4.5);
  });

  it('داكن: أبيض على الأخضر وعلى حالة التمرير ≥ 4.5', () => {
    expect(contrast(WHITE, token('raed-green'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(WHITE, token('raed-green-light'))).toBeGreaterThanOrEqual(4.5);
  });

  it('ثانوي: أخضر على أبيض ≥ 4.5', () => {
    expect(contrast(token('raed-green'), WHITE)).toBeGreaterThanOrEqual(4.5);
  });

  it('وتوثيق السبب: الأبيض على البرتقالي لا يبلغ 4.5 (لذلك لا يُستعمل)', () => {
    expect(contrast(WHITE, token('raed-orange'))).toBeLessThan(4.5);
  });
});

/** كل ملفات المكوّنات والصفحات (بلا الاختبارات). */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [full] : [];
  });
}

/** نص أبيض وخلفية برتقالية داخل نص حرفي واحد (فئات عنصر واحد). */
const WHITE_ON_ORANGE =
  /(['"`])[^'"`]*(?:(?<![\w:-])bg-raed-orange(?![-\w/])[^'"`]*(?<![\w:-])text-white\b|(?<![\w:-])text-white\b[^'"`]*(?<![\w:-])bg-raed-orange(?![-\w/]))[^'"`]*\1/;
const ORANGE_TEXT = /(?<![\w:-])text-raed-orange(?![-\w/])/;

describe('لا رجوع لأزواج ألوان ضعيفة التباين في الواجهات', () => {
  const files = sourceFiles(join(process.cwd(), 'src'));

  it('لا نص أبيض على خلفية برتقالية في السطر نفسه (2.61:1)', () => {
    const offenders = files.flatMap((f) =>
      readFileSync(f, 'utf8')
        .split('\n')
        .flatMap((line, i) =>
          WHITE_ON_ORANGE.test(line) ? [`${f.replace(process.cwd() + '/', '')}:${i + 1}`] : [],
        ),
    );
    expect(offenders).toEqual([]);
  });

  it('نص الروابط والعناوين لا يكون برتقاليًا فاتحًا على خلفية فاتحة: استعمل orange-deep', () => {
    // الأيقونات على الأخضر الداكن مستثناة (برتقالي على أخضر 4.66:1)؛ نمسك الروابط (underline/hover:underline).
    const offenders = files.flatMap((f) =>
      readFileSync(f, 'utf8')
        .split('\n')
        .flatMap((line, i) =>
          ORANGE_TEXT.test(line) && /\bunderline\b|hover:underline/.test(line)
            ? [`${f.replace(process.cwd() + '/', '')}:${i + 1}`]
            : [],
        ),
    );
    expect(offenders).toEqual([]);
  });

  it('وتوثيق السبب: orange-deep على الأبيض يبلغ 4.5 فأكثر', () => {
    expect(contrast(token('raed-orange-deep'), WHITE)).toBeGreaterThanOrEqual(4.5);
  });

  it('على الأخضر الداكن (التذييل): البرتقالي الأساسي يمرّ، و orange-deep لا يمرّ فلا يُستعمل هناك', () => {
    expect(contrast(token('raed-orange'), token('raed-green'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('raed-orange-deep'), token('raed-green'))).toBeLessThan(4.5);
    const footer = readFileSync(join(process.cwd(), 'src/components/site/Footer.tsx'), 'utf8');
    expect(footer).not.toContain('text-raed-orange-deep');
  });
});

/**
 * ميزانية حجم الأصول الثابتة (الأيقونات وصورة المشاركة): الصور الثقيلة تبطئ كل زيارة على الجوال.
 * أي أصل أكبر من الحد يحتاج ضغطًا (لوحة ألوان محدودة للشعار) أو مبررًا صريحًا برفع الحد هنا.
 */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const MAX_BYTES = 60 * 1024;
const IMAGE = /\.(png|jpe?g|webp|gif|ico)$/i;

function images(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return images(full);
    return IMAGE.test(name) ? [full] : [];
  });
}

describe('ميزانية الأصول الثابتة', () => {
  const files = images(join(process.cwd(), 'src/app'));

  it('توجد أصول لفحصها', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it(`لا صورة في src/app أكبر من ${MAX_BYTES / 1024}KB`, () => {
    const heavy = files
      .filter((f) => statSync(f).size > MAX_BYTES)
      .map(
        (f) => `${f.replace(process.cwd() + '/', '')} (${Math.round(statSync(f).size / 1024)}KB)`,
      );
    expect(heavy).toEqual([]);
  });
});

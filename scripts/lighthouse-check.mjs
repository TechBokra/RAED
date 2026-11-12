// فحص Lighthouse على بناء الإنتاج المحلي لأهم الصفحات العامة (يُشغَّل في CI بعد `next start`).
// يفشل عند: إتاحة < 0.95، أو أفضل الممارسات < 0.9، أو CLS > 0.1، أو وزن الصفحة > 600KiB.
// درجة الأداء تُطبع ولا تُفرض: عدّاد الأداء يتذبذب على مشغّلات CI المشتركة، فنفرض ما هو ثابت (الحجم والإزاحة).
// الاستعمال: LH_BASE_URL=http://localhost:3400 CHROME_PATH=... node scripts/lighthouse-check.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.env.LH_BASE_URL ?? 'http://localhost:3400';
const PAGES = ['/', '/pricing', '/how-it-works', '/login'];
const LIMITS = { accessibility: 0.95, 'best-practices': 0.9, cls: 0.1, kib: 600 };

const dir = mkdtempSync(join(tmpdir(), 'lh-'));
const failures = [];

for (const path of PAGES) {
  const out = join(dir, `${path.replace(/\W+/g, '_') || 'home'}.json`);
  execFileSync(
    'npx',
    [
      '--yes',
      'lighthouse@12',
      `${base}${path}`,
      '--quiet',
      '--chrome-flags=--headless=new --no-sandbox',
      '--only-categories=performance,accessibility,best-practices',
      '--output=json',
      `--output-path=${out}`,
    ],
    { stdio: 'inherit' },
  );
  const r = JSON.parse(readFileSync(out, 'utf8'));
  const score = (id) => r.categories[id]?.score ?? 0;
  const cls = r.audits['cumulative-layout-shift']?.numericValue ?? 0;
  const kib = (r.audits['total-byte-weight']?.numericValue ?? 0) / 1024;
  console.log(
    `${path}: أداء ${score('performance')} · إتاحة ${score('accessibility')} · ممارسات ${score('best-practices')} · CLS ${cls.toFixed(3)} · ${Math.round(kib)}KiB`,
  );
  if (score('accessibility') < LIMITS.accessibility)
    failures.push(`${path}: الإتاحة ${score('accessibility')}`);
  if (score('best-practices') < LIMITS['best-practices'])
    failures.push(`${path}: أفضل الممارسات ${score('best-practices')}`);
  if (cls > LIMITS.cls) failures.push(`${path}: CLS ${cls.toFixed(3)}`);
  if (kib > LIMITS.kib) failures.push(`${path}: الوزن ${Math.round(kib)}KiB`);
}

if (failures.length > 0) {
  console.error('\nفشل فحص Lighthouse:\n- ' + failures.join('\n- '));
  process.exit(1);
}
console.log('\nكل الصفحات ضمن الميزانية.');

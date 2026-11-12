/**
 * اختبارات حجم حزمة المتصفح: تمنع تسرّب كود الخادم أو مكتبات ثقيلة إلى مكوّنات `'use client'`.
 * تتتبّع الاستيراد المتعدّي (لا المباشر فقط)، وتتوقف عند ملفات `'use server'` لأن المُجمِّع يستبدلها بمراجع.
 * الخلفية: استيراد `node:crypto` عبر `lib/cloudinary` أضاف ~135KB (gzip) إلى الرئيسية، واستيراد ثابت من ملف
 * مخططات Zod أضاف ~30KB إلى /faq وغيرها. القياس: `bun run build` ثم مقارنة أحجام المسارات.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const SRC = join(ROOT, 'src');

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(full);
  }
  return out;
}

const rel = (p: string) => relative(ROOT, p).split('\\').join('/');
const cache = new Map<string, string>();
const read = (p: string) => {
  let t = cache.get(p);
  if (t === undefined) {
    t = readFileSync(p, 'utf8');
    cache.set(p, t);
  }
  return t;
};

/** استيرادات القيم الثابتة فقط (نتجاهل `import type` لأنها تُمحى عند الترجمة). */
const IMPORT =
  /^\s*(?:import|export)\s+(?!type\b)[^;]*?from\s+['"]([^'"]+)['"]|^\s*import\s+['"]([^'"]+)['"]/gm;

function specifiers(text: string): string[] {
  return [...text.matchAll(IMPORT)].map((m) => m[1] ?? m[2] ?? '');
}

function resolveLocal(spec: string, from: string): string | null {
  const base = spec.startsWith('@/')
    ? join(SRC, spec.slice(2))
    : spec.startsWith('.')
      ? resolve(dirname(from), spec)
      : null;
  if (!base) return null;
  for (const c of [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')]) {
    if (existsSync(c)) return c;
  }
  return null;
}

const isClient = (text: string) => /^\s*['"]use client['"]/.test(text);
const isServerActions = (text: string) => /^\s*['"]use server['"]/.test(text);

/** أول وحدة محظورة تصل إليها `file` عبر سلسلة استيراد، أو null. */
function reaches(file: string, banned: (spec: string, from: string) => boolean): string | null {
  const seen = new Set<string>();
  const visit = (f: string): string | null => {
    if (seen.has(f)) return null;
    seen.add(f);
    const text = read(f);
    if (isServerActions(text)) return null;
    const specs = specifiers(text);
    for (const s of specs) if (banned(s, f)) return s;
    for (const s of specs) {
      const next = resolveLocal(s, f);
      if (next) {
        const hit = visit(next);
        if (hit) return hit;
      }
    }
    return null;
  };
  return visit(file);
}

const clientFiles = walk(SRC).filter((f) => isClient(read(f)));

describe('حزمة المتصفح', () => {
  it('مكوّنات العميل لا تصل إلى node:* ولا server-only ولا عميل Supabase', () => {
    const offenders = clientFiles
      .map((f) => [
        rel(f),
        reaches(
          f,
          (s) =>
            s.startsWith('node:') ||
            s === 'server-only' ||
            s.startsWith('@supabase/') ||
            s === '@/lib/integrations/cloudinary' ||
            s === '@/lib/supabase/admin',
        ),
      ])
      .filter(([, hit]) => hit !== null)
      .map(([f, hit]) => `${f} ← ${hit}`);
    expect(offenders).toEqual([]);
  });

  it('Zod لا يدخل حزمة المتصفح إلا من الملفات المسجَّلة (القائمة تنكمش فقط)', () => {
    const reachingZod = clientFiles
      .filter((f) => reaches(f, (s) => s === 'zod') !== null)
      .map(rel)
      .sort();
    const added = reachingZod.filter((f) => !ZOD_BASELINE.includes(f));
    const removed = ZOD_BASELINE.filter((f) => !reachingZod.includes(f));
    // أضِف الثوابت والتسميات في ملف `*-constants.ts`/`constants.ts` بلا Zod، واستوردها من المكوّن.
    expect(added, 'ملفات عميل جديدة تجرّ Zod (~30KB gzip)').toEqual([]);
    expect(removed, 'أُصلحت؛ احذفها من ZOD_BASELINE').toEqual([]);
  });
});

/** لوحات تُحمَّل بعد الدخول (الحزمة تُخزَّن بعد أول زيارة). الصفحات العامة ليست هنا عمدًا. */
const ZOD_BASELINE: readonly string[] = [
  'src/components/admin/AdForm.tsx',
  'src/components/admin/AdaptationSettingForm.tsx',
  'src/components/admin/AdminRoleForm.tsx',
  'src/components/admin/AssignInstructorForm.tsx',
  'src/components/admin/BadgeForm.tsx',
  'src/components/admin/FeatureFlagsForm.tsx',
  'src/components/admin/FinanceForms.tsx',
  'src/components/admin/IncidentStatusForm.tsx',
  'src/components/admin/IncidentTriageForm.tsx',
  'src/components/admin/MeasurementForms.tsx',
  'src/components/admin/RecordingSettingsForm.tsx',
  'src/components/admin/SafeguardingForm.tsx',
  'src/components/admin/SiteSectionsForm.tsx',
  'src/components/admin/SupervisionForm.tsx',
  'src/components/admin/TeenPrivacyForm.tsx',
  'src/components/data-map/DataMapExplorer.tsx',
  'src/components/forms/AvailabilityForm.tsx',
  'src/components/forms/DataRequestForm.tsx',
  'src/components/forms/EnrollForm.tsx',
  'src/components/forms/InstructorProfileForm.tsx',
  'src/components/forms/ReceiptForm.tsx',
  'src/components/forms/RecordingConsentCard.tsx',
  'src/components/forms/SessionReportForm.tsx',
  'src/components/measurement/MeasurementForm.tsx',
  'src/components/support/IncidentForm.tsx',
];

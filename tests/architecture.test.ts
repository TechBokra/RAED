/**
 * اختبارات معمارية: تفرض قواعد docs/engineering-standards.md آلياً.
 * تفشل عند أول مخالفة برسالة تدل على الملف والقاعدة.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();

function walk(dir: string, exts: string[]): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full, exts));
    else if (exts.some((e) => name.endsWith(e))) out.push(full);
  }
  return out;
}

const rel = (p: string) => relative(ROOT, p);
const read = (p: string) => readFileSync(p, 'utf8');

const srcFiles = walk(join(ROOT, 'src'), ['.ts', '.tsx']);
const nonTestSrc = srcFiles.filter((f) => !/\.test\.tsx?$/.test(f));

describe('البنية والطبقات (§2)', () => {
  it('الصفحات والمكوّنات لا تستورد Supabase مباشرة', () => {
    const offenders = [
      ...walk(join(ROOT, 'src/app'), ['.ts', '.tsx']),
      ...walk(join(ROOT, 'src/components'), ['.ts', '.tsx']),
    ].filter((f) => /from\s+['"](@supabase\/|@\/lib\/supabase)/.test(read(f)));
    expect(offenders.map(rel)).toEqual([]);
  });

  it('lib/ لا يعتمد على app/ أو components/ أو actions/', () => {
    const offenders = walk(join(ROOT, 'src/lib'), ['.ts', '.tsx']).filter((f) =>
      /from\s+['"]@\/(app|components|actions)\b/.test(read(f)),
    );
    expect(offenders.map(rel)).toEqual([]);
  });
});

describe('معالجة الأخطاء (§4)', () => {
  it("لا `throw new Error` داخل actions/ ولا في ملفات 'use server'", () => {
    const offenders = nonTestSrc.filter((f) => {
      const text = read(f);
      const isAction = rel(f).startsWith('src/actions/') || /^\s*['"]use server['"]/m.test(text);
      return isAction && /throw\s+new\s+Error\b/.test(text);
    });
    expect(offenders.map(rel)).toEqual([]);
  });
});

describe('الصدق وعدم كتابة بيانات في الكود (§1)', () => {
  it('لا عناوين بريد مكتوبة في الكود (تُقرأ من متغيرات البيئة/القاعدة)', () => {
    const emailRe = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/;
    const offenders = nonTestSrc.filter((f) => emailRe.test(read(f)));
    expect(offenders.map(rel)).toEqual([]);
  });
});

describe('الأسرار وعميل service_role (§7)', () => {
  it('اسم مفتاح service_role لا يُذكر إلا في env.ts وعميل الإدارة', () => {
    const offenders = nonTestSrc.filter(
      (f) =>
        !['src/lib/env.ts', 'src/lib/supabase/admin.ts'].includes(rel(f)) &&
        /SERVICE_ROLE/.test(read(f)),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it('لا متغير NEXT_PUBLIC_ يحمل اسم سر', () => {
    const offenders = nonTestSrc.filter((f) =>
      /NEXT_PUBLIC_[A-Z_]*(SERVICE|SECRET|PRIVATE)/.test(read(f)),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it("عميل الإدارة لا يُستورد من مكوّنات العميل ('use client') ولا من components/", () => {
    const offenders = nonTestSrc.filter((f) => {
      const text = read(f);
      if (!/lib\/supabase\/admin/.test(text)) return false;
      return rel(f).startsWith('src/components/') || /^\s*['"]use client['"]/m.test(text);
    });
    expect(offenders.map(rel)).toEqual([]);
  });
});

describe('لا مسارات دخول تجريبية (§1، §7)', () => {
  it('لا مبدّل أدوار ولا جلسة تجريبية في الكود', () => {
    const offenders = nonTestSrc.filter((f) =>
      /demo\s*switcher|demo\s*session|DemoSession|demoSession|switchRole|impersonat/i.test(read(f)),
    );
    expect(offenders.map(rel)).toEqual([]);
  });
});

describe('TypeScript (§3)', () => {
  it('لا `as any` ولا `@ts-ignore` في الكود', () => {
    const offenders = srcFiles.filter((f) => /\bas\s+any\b|@ts-ignore/.test(read(f)));
    expect(offenders.map(rel)).toEqual([]);
  });
});

describe('قاعدة البيانات (§6)', () => {
  const migrations = walk(join(ROOT, 'supabase/migrations'), ['.sql']);

  it('أسماء الـmigrations بالصيغة YYYYMMDDHHMMSS_وصف.sql', () => {
    const bad = migrations.filter((f) => !/\/\d{14}_[a-z0-9_]+\.sql$/.test(f));
    expect(bad.map(rel)).toEqual([]);
  });

  it('كل جدول في public عليه RLS مفعّل في نفس ملف الـmigration', () => {
    const missing: string[] = [];
    for (const f of migrations) {
      const text = read(f);
      const created = [
        ...text.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?public\.([a-z_][a-z0-9_]*)/gi),
      ].map((m) => (m[1] ?? '').toLowerCase());
      for (const table of created) {
        const re = new RegExp(
          `alter\\s+table\\s+public\\.${table}\\s+enable\\s+row\\s+level\\s+security`,
          'i',
        );
        if (!re.test(text)) missing.push(`${rel(f)} → ${table}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('كل migration تبدأ برأس يشرح الغرض', () => {
    const bad = migrations.filter(
      (f) => !/^--[^\n]*\n--[^\n]*\n/.test(read(f)) || !/الغرض|الفكرة/.test(read(f).slice(0, 1500)),
    );
    expect(bad.map(rel)).toEqual([]);
  });
});

describe('الاتساق وعدم التكرار (§16)', () => {
  const actions = walk(join(ROOT, 'src/actions'), ['.ts']);

  it('الـactions تقرأ FormData بمساعدات lib/forms لا بدوال محلية', () => {
    const offenders = actions.filter((f) =>
      /function\s+(str|formValue)\s*\(\s*formData\s*:/.test(read(f)),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it('حالة النموذج من lib/result (ActionState/FormAction) لا أنواع مكررة في كل ملف', () => {
    const offenders = [...actions, ...walk(join(ROOT, 'src/components'), ['.tsx'])].filter((f) =>
      /export type \w+State = Result</.test(read(f)),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it('رسائل أخطاء القاعدة تمر بـdbUserMessage (لا تسريب رسائل Postgres الإنجليزية)', () => {
    const offenders = actions.filter((f) =>
      /error\.code\s*===\s*'(23514|42501)'\s*\?\s*error\.message/.test(read(f)),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it('الصفحات تتحقق من معرّف المسار بـisUuid لا بتعبير نمطي محلي', () => {
    const offenders = walk(join(ROOT, 'src/app'), ['.tsx']).filter((f) =>
      /\[0-9a-f-\]\{36\}/.test(read(f)),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it('لا أنماط حقول مكررة محليًا في النماذج: تُستورد من components/ui/styles', () => {
    const offenders = walk(join(ROOT, 'src/components'), ['.tsx'])
      .filter((f) => !f.includes(`${join('src', 'components', 'ui')}`))
      .filter((f) => /^const (inputClass|areaClass)\s*=/m.test(read(f)));
    expect(offenders.map(rel)).toEqual([]);
  });

  it('رسالة تعذّر التحميل تأتي من <LoadError> لا نصًا مكررًا في الصفحات', () => {
    const offenders = walk(join(ROOT, 'src/app'), ['.tsx']).filter((f) =>
      /تعذّر تحميل[^<]*الآن/.test(read(f)),
    );
    expect(offenders.map(rel)).toEqual([]);
  });
});

describe('الصفحات العامة (التسويق)', () => {
  const publicFiles = [
    ...walk(join(ROOT, 'src/components/marketing'), ['.tsx']),
    ...walk(join(ROOT, 'src/app/pricing'), ['.tsx']),
    join(ROOT, 'src/app/page.tsx'),
  ].filter((f) => !/\.test\.tsx?$/.test(f));

  it('لا أسعار مكتوبة في الكود: الأسعار من program_plans فقط', () => {
    const offenders = publicFiles.filter((f) =>
      /[0-9٠-٩][0-9٠-٩,.،]*\s*(جنيه|ج\.م|EGP)/.test(read(f)),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it('كل رابط داخلي في القائمة والتذييل له صفحة فعلية', () => {
    const links = new Set<string>();
    for (const f of ['src/components/site/Navbar.tsx', 'src/components/site/Footer.tsx']) {
      for (const m of read(join(ROOT, f)).matchAll(/href[:=]\s*['"{]*['"](\/[a-z-]*)['"]/g)) {
        if (m[1]) links.add(m[1]);
      }
    }
    const missing = [...links].filter(
      (href) =>
        !existsSync(join(ROOT, 'src/app', href === '/' ? '' : href, 'page.tsx')) &&
        !existsSync(join(ROOT, 'src/app/(auth)', href, 'page.tsx')),
    );
    expect(links.size).toBeGreaterThan(5);
    expect(missing).toEqual([]);
  });

  it('لا وسوم «البند …» الداخلية في الصفحات العامة', () => {
    const offenders = nonTestSrc.filter(
      (f) => /components\/[A-Za-z]+Section\.tsx$/.test(f) && /<span>البند/.test(read(f)),
    );
    expect(offenders.map(rel)).toEqual([]);
  });
});

describe('الموبايل (RWD)', () => {
  const appFiles = walk(join(ROOT, 'src'), ['.tsx']).filter((f) => !/\.test\.tsx$/.test(f));

  it('كل جدول داخل حاوية overflow-x-auto وله عرض أدنى (يُمرَّر أفقيًا بدل أن يُعصَر)', () => {
    const offenders = appFiles.filter((f) => {
      const src = read(f);
      return (
        /<table/.test(src) && !(/overflow-x-auto/.test(src) && /<table[^>]*min-w-\[/.test(src))
      );
    });
    expect(offenders.map(rel)).toEqual([]);
  });

  it('ترويسة اللوحات من AppHeader الموحّدة لا نسخًا مكررة في الـlayouts', () => {
    const layouts = ['account', 'admin', 'instructor', 'student'].map((d) =>
      join(ROOT, 'src/app', d, 'layout.tsx'),
    );
    const offenders = layouts.filter((f) => !/<AppHeader/.test(read(f)) || /<header/.test(read(f)));
    expect(offenders.map(rel)).toEqual([]);
  });

  it('لا عروض ثابتة كبيرة بالبكسل تكسر الهاتف (w-[NNNpx] ≥ 360 أو min-w-[NNNpx] ≥ 360)', () => {
    const offenders = appFiles.filter((f) =>
      /(?<![\w-])(?:min-)?w-\[(3[6-9]\d|[4-9]\d\d|\d{4,})px\]/.test(read(f)),
    );
    expect(offenders.map(rel)).toEqual([]);
  });
});

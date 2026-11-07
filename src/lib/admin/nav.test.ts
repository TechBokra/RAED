import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { activeNavHref, ADMIN_NAV_GROUPS, visibleNavGroups } from './nav';

const ADMIN_DIR = join(process.cwd(), 'src', 'app', 'admin');
const ITEMS = ADMIN_NAV_GROUPS.flatMap((g) => g.items);

describe('قائمة لوحة الإدارة', () => {
  it('الروابط ومعرّفات المجموعات فريدة', () => {
    expect(new Set(ITEMS.map((i) => i.href)).size).toBe(ITEMS.length);
    expect(new Set(ADMIN_NAV_GROUPS.map((g) => g.id)).size).toBe(ADMIN_NAV_GROUPS.length);
  });

  it('كل صفحة إدارية لها مكان في القائمة وكل رابط له صفحة', () => {
    const dirs = readdirSync(ADMIN_DIR).filter(
      (d) =>
        statSync(join(ADMIN_DIR, d)).isDirectory() && existsSync(join(ADMIN_DIR, d, 'page.tsx')),
    );
    const inNav = new Set(ITEMS.map((i) => i.href.replace('/admin/', '')));
    expect(dirs.filter((d) => !inNav.has(d))).toEqual([]);
    expect([...inNav].filter((d) => !dirs.includes(d))).toEqual([]);
  });

  it('الصلاحية في القائمة تطابق ما تفرضه الصفحة نفسها', () => {
    for (const item of ITEMS) {
      const src = readFileSync(join(process.cwd(), 'src', 'app', item.href, 'page.tsx'), 'utf8');
      const enforced = [...src.matchAll(/requirePermission\('(\w+)'\)/g)].map((m) => m[1]);
      if (item.permission) {
        expect(enforced, item.href).toContain(item.permission);
      } else {
        expect(enforced, item.href).toEqual([]);
      }
    }
  });

  it('لكل رابط شرح قصير وتسمية', () => {
    for (const item of ITEMS) {
      expect(item.label.length, item.href).toBeGreaterThan(1);
      expect(item.hint.length, item.href).toBeGreaterThan(5);
    }
  });

  it('لا تتجاوز أي مجموعة ستة روابط (الزحام هو سبب إعادة التنظيم)', () => {
    for (const g of ADMIN_NAV_GROUPS) expect(g.items.length, g.id).toBeLessThanOrEqual(6);
  });
});

describe('visibleNavGroups', () => {
  it('المدير العام يرى الكل', () => {
    const all = visibleNavGroups(() => true).flatMap((g) => g.items);
    expect(all).toHaveLength(ITEMS.length);
  });

  it('من لا يملك صلاحية لا يرى صفحاتها، وتختفي المجموعة الفارغة', () => {
    const groups = visibleNavGroups((p) => p === 'canManageIncidents');
    const hrefs = groups.flatMap((g) => g.items.map((i) => i.href));
    expect(hrefs).toContain('/admin/incidents');
    expect(hrefs).toContain('/admin/measurement'); // بلا صلاحية محددة
    expect(hrefs).not.toContain('/admin/finance');
    expect(groups.find((g) => g.id === 'money')).toBeUndefined();
  });
});

describe('activeNavHref', () => {
  it('يطابق الصفحة وصفحاتها الفرعية', () => {
    expect(activeNavHref('/admin/curriculum')).toBe('/admin/curriculum');
    expect(activeNavHref('/admin/curriculum/abc')).toBe('/admin/curriculum');
  });

  it('لا يخلط الروابط المتشابهة البداية', () => {
    expect(activeNavHref('/admin/members')).toBe('/admin/members');
    expect(activeNavHref('/admin/messages')).toBe('/admin/messages');
  });

  it('النظرة العامة وما ليس في القائمة: لا شيء', () => {
    expect(activeNavHref('/admin')).toBeNull();
    expect(activeNavHref('/admin/unknown')).toBeNull();
  });
});

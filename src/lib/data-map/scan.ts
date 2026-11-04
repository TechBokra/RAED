import { z } from 'zod';

import { type GroupId, groupOfTable } from './graph';

/** ناتج دالة القاعدة `admin_data_map_scan` (قياس حقيقي لحظة الاستدعاء). */
const scanSchema = z.object({
  scanned_at: z.string(),
  db: z.object({
    size_bytes: z.number(),
    connections: z.number(),
    max_connections: z.number(),
    tables: z.number(),
    rls_tables: z.number(),
    policies: z.number(),
    buckets: z.number(),
    objects: z.number(),
  }),
  tables: z.array(z.object({ name: z.string(), rows: z.number(), bytes: z.number() })),
  items: z.array(z.object({ key: z.string(), count: z.number(), oldest_hours: z.number() })),
});

export type Scan = z.infer<typeof scanSchema>;

/** يتحقق من شكل الناتج؛ null إن لم يطابق (لا نعرض أرقامًا مشكوكًا فيها). */
export function parseScan(raw: unknown): Scan | null {
  const parsed = scanSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

const numberFormat = new Intl.NumberFormat('ar-EG');
export const formatCount = (n: number) => numberFormat.format(n);

/** حجم بالبايت بصيغة مقروءة (KB/MB/GB) بأرقام عربية. */
export function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  const shown = i === 0 ? String(Math.round(value)) : value.toFixed(value >= 100 ? 0 : 1);
  return `${numberFormat.format(Number(shown))} ${units[i]}`;
}

/** عمر بالساعات بصيغة بشرية («أقل من ساعة»، «٢٦ ساعة»، «٣ أيام»). */
export function formatAge(hours: number): string {
  if (hours < 1) return 'أقل من ساعة';
  if (hours < 48) return `${formatCount(Math.floor(hours))} ساعة`;
  return `${formatCount(Math.floor(hours / 24))} أيام`;
}

type ItemMeta = {
  title: string;
  fix: string;
  href: string;
  node: string;
  /** يصير تحذيرًا إن تجاوز عمر الأقدم هذا الحد (ساعات)؛ null = معلومة فقط. */
  warnAfterHours: number | null;
  /** يدخل في «المهام المفتوحة» (ما ينتظر قرارًا) بخلاف المعلومات. */
  task: boolean;
};

/** معنى كل عنصر انتباه تعيده الدالة، وأين يُعالَج. المفتاح ثابت بين القاعدة والتطبيق. */
const ITEM_META: Record<string, ItemMeta> = {
  payments_awaiting: {
    title: 'مدفوعات بانتظار التأكيد',
    fix: 'راجع الإيصالات وأكّد الدفع أو ارفضه بسبب.',
    href: '/admin/enrollments',
    node: 'g-enroll',
    warnAfterHours: 24,
    task: true,
  },
  enrollments_unassigned: {
    title: 'اشتراكات فعّالة بلا مدرب',
    fix: 'أسند مدربًا من اقتراحات الأنسب.',
    href: '/admin/enrollments',
    node: 'g-enroll',
    warnAfterHours: 24,
    task: true,
  },
  join_requests_open: {
    title: 'طلبات انضمام مدربين مفتوحة',
    fix: 'ابدأ المراجعة أو ارفض بسبب.',
    href: '/admin/join-requests',
    node: 'g-trainers',
    warnAfterHours: 72,
    task: true,
  },
  data_requests_open: {
    title: 'طلبات بيانات (خصوصية) مفتوحة',
    fix: 'عالجها في الوقت المعلن للأسرة.',
    href: '/admin/data-requests',
    node: 'g-identity',
    warnAfterHours: 72,
    task: true,
  },
  intro_sessions_new: {
    title: 'جلسات تعريفية تنتظر جدولة',
    fix: 'حدّد المدرب والموعد.',
    href: '/admin/intake',
    node: 'g-enroll',
    warnAfterHours: 24,
    task: true,
  },
  offering_interests_new: {
    title: 'اهتمام بورش واستشارات جديد',
    fix: 'تواصل مع ولي الأمر وسجّل النتيجة.',
    href: '/admin/offerings',
    node: 'g-site',
    warnAfterHours: 48,
    task: true,
  },
  change_requests_pending: {
    title: 'طلبات تغيير مواعيد معلّقة',
    fix: 'اقبل أو ارفض لتتحرك الجلسة.',
    href: '/admin/session-changes',
    node: 'g-enroll',
    warnAfterHours: 24,
    task: true,
  },
  incidents_open: {
    title: 'بلاغات جلسات مفتوحة',
    fix: 'ابدأ المعالجة، فالبلاغ قد يخص سلامة طفل.',
    href: '/admin/incidents',
    node: 'g-enroll',
    warnAfterHours: 12,
    task: true,
  },
  challenges_draft: {
    title: 'تحديات مسودة بانتظار المراجعة',
    fix: 'راجعها (والديني والصحي بمراجعة بشرية متخصصة) ثم انشرها.',
    href: '/admin/challenges',
    node: 'g-challenges',
    warnAfterHours: null,
    task: false,
  },
  notifications_stale: {
    title: 'إشعارات قديمة مقروءة (أكثر من 90 يومًا)',
    fix: 'مرشّحة للتنظيف الدوري حين يكبر الجدول.',
    href: '',
    node: 'g-messages',
    warnAfterHours: null,
    task: false,
  },
};

export type Severity = 'warn' | 'info';

export type Finding = {
  key: string;
  severity: Severity;
  title: string;
  detail: string;
  fix: string;
  /** رابط المعالجة، أو null حين لا صفحة لها. */
  href: string | null;
  node: string;
};

const CONNECTIONS_WARN_RATIO = 0.7;

/** نقاط الانتباه: تحذيرات أولًا ثم معلومات، وفي كل فئة الأكثر عددًا أولًا. */
export function deriveFindings(scan: Scan): Finding[] {
  const findings: Finding[] = [];

  for (const item of scan.items) {
    const meta = ITEM_META[item.key];
    if (!meta || item.count === 0) continue;
    const overdue = meta.warnAfterHours !== null && item.oldest_hours >= meta.warnAfterHours;
    const age = item.oldest_hours > 0 ? ` · الأقدم منذ ${formatAge(item.oldest_hours)}` : '';
    findings.push({
      key: item.key,
      severity: overdue ? 'warn' : 'info',
      title: meta.title,
      detail: `${formatCount(item.count)}${age}`,
      fix: meta.fix,
      href: meta.href || null,
      node: meta.node,
    });
  }

  const { connections, max_connections: max, tables, rls_tables: rls } = scan.db;
  if (max > 0 && connections / max >= CONNECTIONS_WARN_RATIO) {
    findings.push({
      key: 'connections_high',
      severity: 'warn',
      title: 'اتصالات القاعدة قريبة من الحد',
      detail: `${formatCount(connections)} من ${formatCount(max)}`,
      fix: 'افحص الاستعلامات البطيئة أو ارفع الخطة قبل الازدحام.',
      href: null,
      node: 'a-postgrest',
    });
  }
  if (rls < tables) {
    findings.push({
      key: 'rls_missing',
      severity: 'warn',
      title: 'جداول بلا حماية صفوف (RLS)',
      detail: `${formatCount(tables - rls)} من ${formatCount(tables)}`,
      fix: 'فعّل RLS وأضف سياسات فورًا؛ هذا مكشوف لأي زائر.',
      href: null,
      node: 'a-postgrest',
    });
  }

  const rank = (f: Finding) => (f.severity === 'warn' ? 0 : 1);
  const count = (f: Finding) => scan.items.find((i) => i.key === f.key)?.count ?? 0;
  return findings.sort((a, b) => rank(a) - rank(b) || count(b) - count(a));
}

export type StatCardData = {
  id: string;
  label: string;
  value: string;
  sub: string;
  warn: boolean;
};

/** بطاقات المؤشرات العلوية، كلها من القياس الحي. */
export function deriveCards(scan: Scan, findings: readonly Finding[]): StatCardData[] {
  const byKey = new Map(scan.items.map((i) => [i.key, i]));
  const tasks = scan.items.filter((i) => ITEM_META[i.key]?.task);
  const openTasks = tasks.reduce((sum, i) => sum + i.count, 0);
  const oldest = tasks.reduce((max, i) => (i.count > 0 ? Math.max(max, i.oldest_hours) : max), 0);
  const tasksWarn = findings.some((f) => f.severity === 'warn' && ITEM_META[f.key]?.task);
  const rows = (name: string) => scan.tables.find((t) => t.name === name)?.rows ?? 0;
  const payments = byKey.get('payments_awaiting');
  const { connections, max_connections: max } = scan.db;
  const connWarn = max > 0 && connections / max >= CONNECTIONS_WARN_RATIO;
  const stale = byKey.get('notifications_stale')?.count ?? 0;

  return [
    {
      id: 'tasks',
      label: 'مهام مفتوحة',
      value: formatCount(openTasks),
      sub: openTasks === 0 ? 'لا شيء ينتظر قرارك' : `الأقدم منذ ${formatAge(oldest)}`,
      warn: tasksWarn,
    },
    {
      id: 'db',
      label: 'حجم القاعدة',
      value: formatBytes(scan.db.size_bytes),
      sub: `${formatCount(scan.db.tables)} جدولًا`,
      warn: false,
    },
    {
      id: 'connections',
      label: 'الاتصالات',
      value: `${formatCount(connections)} / ${formatCount(max)}`,
      sub: connWarn ? 'قريبة من الحد' : 'بعيدة عن الحد',
      warn: connWarn,
    },
    {
      id: 'notifications',
      label: 'الإشعارات',
      value: formatCount(rows('notifications')),
      sub: `${formatCount(stale)} قديمة مقروءة`,
      warn: false,
    },
    {
      id: 'payments',
      label: 'مدفوعات بانتظار التأكيد',
      value: formatCount(payments?.count ?? 0),
      sub: `من ${formatCount(rows('enrollments'))} اشتراكًا`,
      warn: findings.some((f) => f.key === 'payments_awaiting' && f.severity === 'warn'),
    },
  ];
}

export type GroupStat = { id: GroupId | 'unclassified'; tables: number; rows: number };

/** مجموع صفوف كل مجموعة جداول؛ الجداول غير المصنّفة تُجمع تحت «unclassified» لتظهر ولا تُخفى. */
export function summarizeGroups(scan: Scan): GroupStat[] {
  const map = new Map<GroupStat['id'], GroupStat>();
  for (const t of scan.tables) {
    const id = groupOfTable(t.name) ?? 'unclassified';
    const cur = map.get(id) ?? { id, tables: 0, rows: 0 };
    cur.tables += 1;
    cur.rows += t.rows;
    map.set(id, cur);
  }
  return [...map.values()];
}

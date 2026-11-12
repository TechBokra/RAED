/**
 * طوبولوجيا «خريطة البيانات»: من يصل إلى ماذا ومن أين تمر البيانات. هذا وصف ثابت لبنية المنصة
 * (لا أرقام فيه)؛ الأرقام الحيّة تأتي من دالة الفحص وتُركَّب فوقه في الواجهة.
 * أي جدول جديد في القاعدة يجب أن يُنسب إلى مجموعة هنا (يفرضه اختبار على ملفات الـmigrations).
 */

export type Column = 'people' | 'vercel' | 'api' | 'tables' | 'external';

export type MapNode = {
  id: string;
  column: Column;
  title: string;
  sub: string;
  /** أعلى حافة للعقدة في إحداثيات الرسم. */
  y: number;
  /** خدمة مؤجَّلة (تُرسم بخط متقطع). */
  planned?: boolean;
};

export const VIEW = { width: 1200, height: 700 } as const;
export const NODE_HEIGHT = 54;

/** مركز العمود وعرض عقده في الرسم (من اليمين إلى اليسار كما تُقرأ العربية). */
export const COLUMNS: Record<Column, { x: number; w: number; label: string }> = {
  people: { x: 1090, w: 150, label: 'الناس' },
  vercel: { x: 890, w: 170, label: 'الموقع (Vercel)' },
  api: { x: 690, w: 160, label: 'الواجهة والدخول (Supabase)' },
  tables: { x: 470, w: 200, label: 'الجداول (Supabase)' },
  external: { x: 160, w: 190, label: 'خدمات خارجية' },
};

/** مجموعات الجداول: كل جدول في public ينتمي لواحدة. */
export const TABLE_GROUPS = {
  'g-identity': {
    title: 'الهوية والحسابات',
    tables: [
      'user_profiles',
      'admin_roles',
      'child_profiles',
      'guardian_consents',
      'member_link_codes',
      'signup_attributions',
      'referral_codes',
      'link_code_attempts',
      'data_requests',
    ],
  },
  'g-curriculum': {
    title: 'المنهج والخطط',
    tables: [
      'programs',
      'program_sessions',
      'program_plans',
      'measurement_items',
      'measurement_thresholds',
      'content_imports',
    ],
  },
  'g-enroll': {
    title: 'الاشتراكات والجلسات',
    tables: [
      'enrollments',
      'sessions',
      'purchase_requests',
      'session_change_requests',
      'session_swap_requests',
      'session_incidents',
      'session_feedback',
      'session_qa_reviews',
      'session_reports',
      'measurement_responses',
      'measurement_reviews',
      'intro_sessions',
      'intake_assessments',
      'discount_codes',
      'installment_schemes',
      'enrollment_installments',
      'payment_events',
    ],
  },
  'g-challenges': {
    title: 'التحديات والنقاط',
    tables: [
      'challenge_items',
      'challenge_answer_keys',
      'challenge_assignments',
      'daily_activities',
      'engagement_items',
      'guide_phrases',
      'seasons',
      'points_ledger',
      'points_rules',
      'badges',
      'child_badges',
    ],
  },
  'g-messages': {
    title: 'الرسائل والتقارير',
    tables: [
      'trainer_messages',
      'coach_messages',
      'coach_observations',
      'weekly_reports',
      'notifications',
    ],
  },
  'g-site': {
    title: 'الموقع والإعلانات',
    tables: [
      'site_settings',
      'site_texts',
      'site_text_versions',
      'faq_items',
      'ads',
      'ad_stats_daily',
      'offerings',
      'offering_interests',
      'workshop_sessions',
      'workshop_bookings',
    ],
  },
  'g-trainers': {
    title: 'المدربون ومسارهم',
    tables: [
      'instructors',
      'instructor_profile_requests',
      'trainer_accreditations',
      'trainer_pipeline_steps',
      'trainer_safeguarding',
      'instructor_absences',
      'join_requests',
    ],
  },
  'g-audit': { title: 'سجل التدقيق', tables: ['audit_logs'] },
} as const;

export type GroupId = keyof typeof TABLE_GROUPS;

const GROUP_BY_TABLE = new Map<string, GroupId>(
  (Object.entries(TABLE_GROUPS) as [GroupId, { tables: readonly string[] }][]).flatMap(([id, g]) =>
    g.tables.map((t) => [t, id] as const),
  ),
);

/** مجموعة الجدول، أو undefined إن لم يُصنَّف بعد. */
export function groupOfTable(name: string): GroupId | undefined {
  return GROUP_BY_TABLE.get(name);
}

const GROUP_IDS = Object.keys(TABLE_GROUPS) as GroupId[];
const TABLE_TOP = 90;
const TABLE_STEP = 66;

export const NODES: readonly MapNode[] = [
  // الناس
  { id: 'p-visitor', column: 'people', title: 'زائر', sub: 'يتصفّح ويطلب', y: 100 },
  { id: 'p-guardian', column: 'people', title: 'ولي أمر', sub: 'يشترك ويدفع ويتابع', y: 215 },
  { id: 'p-child', column: 'people', title: 'طفل · مستخدم', sub: 'جلسات وتحديات', y: 330 },
  { id: 'p-instructor', column: 'people', title: 'مدرب', sub: 'جلسات ورسائل', y: 445 },
  { id: 'p-admin', column: 'people', title: 'إدارة', sub: 'قرارات وإعدادات', y: 560 },
  // الموقع
  { id: 'v-public', column: 'vercel', title: 'الصفحات العامة', sub: 'مخزَّنة 5 دقائق', y: 130 },
  { id: 'v-proxy', column: 'vercel', title: 'حارس الدخول', sub: 'proxy.ts · الجلسة', y: 270 },
  {
    id: 'v-dash',
    column: 'vercel',
    title: 'اللوحات الأربع',
    sub: 'لكل دور لوحته',
    y: 410,
  },
  { id: 'v-api', column: 'vercel', title: 'مسارات API', sub: 'الإعلانات · المهام · الصحة', y: 550 },
  // الواجهة والدخول
  { id: 'a-auth', column: 'api', title: 'تسجيل الدخول', sub: 'Supabase Auth', y: 120 },
  {
    id: 'a-postgrest',
    column: 'api',
    title: 'واجهة القاعدة',
    sub: 'PostgREST + حماية RLS',
    y: 290,
  },
  { id: 'a-storage', column: 'api', title: 'التخزين الخاص', sub: 'إيصالات الدفع', y: 470 },
  // الجداول
  ...GROUP_IDS.map((id, i): MapNode => ({
    id,
    column: 'tables',
    title: TABLE_GROUPS[id].title,
    sub: '',
    y: TABLE_TOP + TABLE_STEP * i,
  })),
  // خدمات خارجية
  { id: 'x-daily', column: 'external', title: 'Daily', sub: 'غرف الجلسات المباشرة', y: 150 },
  { id: 'x-cloudinary', column: 'external', title: 'Cloudinary', sub: 'الصور العامة فقط', y: 290 },
  { id: 'x-whatsapp', column: 'external', title: 'واتساب', sub: 'روابط تواصل جاهزة', y: 430 },
  {
    id: 'x-resend',
    column: 'external',
    title: 'البريد (Resend)',
    sub: 'مؤجَّل',
    y: 570,
    planned: true,
  },
];

export const NODE_BY_ID = new Map(NODES.map((n) => [n.id, n]));

/** اتجاه الاتصال من اليمين لليسار؛ كل زوج [من، إلى]. */
export const EDGES: readonly (readonly [string, string])[] = [
  ['p-visitor', 'v-public'],
  ['p-visitor', 'v-api'],
  ['p-guardian', 'v-public'],
  ['p-guardian', 'v-proxy'],
  ['p-child', 'v-proxy'],
  ['p-instructor', 'v-proxy'],
  ['p-admin', 'v-proxy'],
  ['v-proxy', 'v-dash'],
  ['v-proxy', 'a-auth'],
  ['v-dash', 'a-auth'],
  ['v-public', 'a-postgrest'],
  ['v-dash', 'a-postgrest'],
  ['v-api', 'a-postgrest'],
  ['v-dash', 'a-storage'],
  ...GROUP_IDS.map((g) => ['a-postgrest', g] as const),
  ['v-dash', 'x-daily'],
  ['v-public', 'x-cloudinary'],
  ['v-dash', 'x-cloudinary'],
  ['v-dash', 'x-whatsapp'],
  ['v-dash', 'x-resend'],
];

export type Journey = {
  id: string;
  label: string;
  /** مسارات متتابعة؛ كل زوجين متجاورين يجب أن يكونا اتصالًا موجودًا. */
  paths: readonly (readonly string[])[];
};

export const JOURNEYS: readonly Journey[] = [
  {
    id: 'visitor',
    label: 'زائر يتصفّح',
    paths: [
      ['p-visitor', 'v-public', 'a-postgrest', 'g-site'],
      ['v-public', 'a-postgrest', 'g-curriculum'],
      ['v-public', 'x-cloudinary'],
    ],
  },
  {
    id: 'signup',
    label: 'ولي أمر يشترك ويدفع',
    paths: [
      ['p-guardian', 'v-proxy', 'a-auth'],
      ['p-guardian', 'v-proxy', 'v-dash', 'a-postgrest', 'g-identity'],
      ['v-dash', 'a-postgrest', 'g-enroll'],
      ['v-dash', 'a-storage'],
    ],
  },
  {
    id: 'confirm',
    label: 'الإدارة تؤكد الدفع',
    paths: [
      ['p-admin', 'v-proxy', 'v-dash', 'a-postgrest', 'g-enroll'],
      ['a-postgrest', 'g-audit'],
      ['v-dash', 'a-storage'],
    ],
  },
  {
    id: 'session',
    label: 'جلسة مباشرة',
    paths: [
      ['p-child', 'v-proxy', 'v-dash', 'a-postgrest', 'g-enroll'],
      ['p-instructor', 'v-proxy', 'v-dash', 'x-daily'],
      ['a-postgrest', 'g-curriculum'],
    ],
  },
  {
    id: 'challenges',
    label: 'التحديات اليومية',
    paths: [['p-child', 'v-proxy', 'v-dash', 'a-postgrest', 'g-challenges']],
  },
  {
    id: 'messages',
    label: 'رسائل وتقارير',
    paths: [
      ['p-instructor', 'v-proxy', 'v-dash', 'a-postgrest', 'g-messages'],
      ['p-guardian', 'v-proxy', 'v-dash'],
    ],
  },
  {
    id: 'trainers',
    label: 'اعتماد المدربين',
    paths: [
      ['p-admin', 'v-proxy', 'v-dash', 'a-postgrest', 'g-trainers'],
      ['p-instructor', 'v-proxy', 'v-dash'],
    ],
  },
  {
    id: 'ads',
    label: 'الإعلانات',
    paths: [
      ['p-visitor', 'v-api', 'a-postgrest', 'g-site'],
      ['p-admin', 'v-proxy', 'v-dash', 'a-postgrest', 'g-site'],
    ],
  },
];

const edgeKey = (a: string, b: string) => `${a}>${b}`;
const EDGE_KEYS = new Set(EDGES.map(([a, b]) => edgeKey(a, b)));

export function hasEdge(a: string, b: string): boolean {
  return EDGE_KEYS.has(edgeKey(a, b));
}

/** عقد وحواف رحلة، أو الجوار المباشر لعقدة واحدة. */
export type Highlight = { nodes: ReadonlySet<string>; edges: ReadonlySet<string> };

export function journeyHighlight(journey: Journey): Highlight {
  const nodes = new Set<string>();
  const edges = new Set<string>();
  for (const path of journey.paths) {
    path.forEach((id, i) => {
      nodes.add(id);
      const next = path[i + 1];
      if (next) edges.add(edgeKey(id, next));
    });
  }
  return { nodes, edges };
}

export function neighborhoodHighlight(nodeId: string): Highlight {
  const nodes = new Set([nodeId]);
  const edges = new Set<string>();
  for (const [a, b] of EDGES) {
    if (a === nodeId || b === nodeId) {
      nodes.add(a);
      nodes.add(b);
      edges.add(edgeKey(a, b));
    }
  }
  return { nodes, edges };
}

export { edgeKey };

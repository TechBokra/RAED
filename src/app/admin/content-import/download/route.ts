import { exportContent, loadAuthoringPlan } from '@/data/content-import/content-import-export';
import { requirePermission } from '@/lib/auth/session';
import { summarizeAuthoring } from '@/lib/content-import/authoring';
import { challengesKind } from '@/lib/content-import/kinds/curriculum';
import { kindById, KINDS } from '@/lib/content-import/registry';
import { buildAuthoringWorkbook, buildCsv, buildWorkbook } from '@/lib/content-import/workbook';

export const dynamic = 'force-dynamic';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function disposition(arabic: string, ascii: string): string {
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(arabic)}`;
}

/**
 * تنزيل قالب فارغ أو المحتوى الحالي بنفس القالب.
 * ?kind=all|<نوع>  &mode=template|current  &format=xlsx|csv (CSV لنوع واحد فقط)
 * ?mode=authoring: قالب تأليف التحديات الاحتياطية مع الناقص لكل جلسة (xlsx فقط).
 */
export async function GET(request: Request): Promise<Response> {
  await requirePermission('canManageContent');
  const url = new URL(request.url);
  if (url.searchParams.get('mode') === 'authoring') {
    const plan = await loadAuthoringPlan();
    if (!plan) return new Response('تعذّرت قراءة المحتوى', { status: 503 });
    const body = await buildAuthoringWorkbook(challengesKind, plan, summarizeAuthoring(plan));
    return new Response(new Uint8Array(body), {
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Type': XLSX,
        'Content-Disposition': disposition(
          'قالب-تأليف-التحديات.xlsx',
          'raed-authoring-challenges.xlsx',
        ),
      },
    });
  }
  const kindParam = url.searchParams.get('kind') ?? 'all';
  const current = url.searchParams.get('mode') === 'current';
  const csv = url.searchParams.get('format') === 'csv';
  const one = kindParam === 'all' ? undefined : kindById(kindParam);
  if (kindParam !== 'all' && !one) return new Response('نوع غير معروف', { status: 400 });
  if (csv && !one) return new Response('CSV لنوع واحد فقط', { status: 400 });

  const kinds = one ? [one] : KINDS;
  const data = current ? await exportContent(kinds) : new Map();
  if (!data) return new Response('تعذّرت قراءة المحتوى', { status: 503 });

  const stem = `${current ? 'المحتوى-الحالي' : 'قالب'}-${one?.sheet ?? 'كل-الأنواع'}`;
  const asciiStem = `${current ? 'raed-content' : 'raed-template'}-${one?.id ?? 'all'}`;
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

  if (csv && one) {
    return new Response(buildCsv(one, data.get(one.id) ?? []), {
      headers: {
        ...headers,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': disposition(`${stem}.csv`, `${asciiStem}.csv`),
      },
    });
  }
  const body = await buildWorkbook(kinds, data);
  return new Response(new Uint8Array(body), {
    headers: {
      ...headers,
      'Content-Type': XLSX,
      'Content-Disposition': disposition(`${stem}.xlsx`, `${asciiStem}.xlsx`),
    },
  });
}

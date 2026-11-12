import { getPublicWorkshopSessions } from '@/data/commerce/workshop-sessions';

// المقاعد المتبقية تتغير مع كل حجز، فلا يُخزَّن الرد؛ تستدعيه جزيرة العميل في صفحة الورش.
export const dynamic = 'force-dynamic';

export async function GET() {
  const sessions = await getPublicWorkshopSessions();
  if (!sessions) {
    return Response.json(
      { sessions: [] },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  return Response.json({ sessions }, { headers: { 'Cache-Control': 'no-store' } });
}

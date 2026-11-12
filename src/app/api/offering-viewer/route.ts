import { getOfferingViewer } from '@/data/commerce/offerings';

// يتبع جلسة الزائر، فلا يُخزَّن أبدًا؛ تستدعيه جزيرة العميل في صفحة الورش فقط عند وجود جلسة.
export const dynamic = 'force-dynamic';

export async function GET() {
  const viewer = await getOfferingViewer();
  return Response.json(viewer, { headers: { 'Cache-Control': 'private, no-store' } });
}

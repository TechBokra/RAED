import 'server-only';

import { headers } from 'next/headers';

/** رابط صفحة الدخول بحسب النطاق الذي يتصفح منه الإداري الآن (للرسائل المرسلة)، أو undefined إن تعذّر. */
export async function loginUrl(): Promise<string | undefined> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (!host || !/^[a-z0-9.-]+(:\d{1,5})?$/i.test(host)) return undefined;
  const proto = h.get('x-forwarded-proto') === 'http' ? 'http' : 'https';
  return `${proto}://${host}/login`;
}

/** أصل الموقع (https://النطاق) بحسب النطاق الذي يتصفح منه المستخدم الآن، أو undefined إن تعذّر. */
export async function siteOrigin(): Promise<string | undefined> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (!host || !/^[a-z0-9.-]+(:\d{1,5})?$/i.test(host)) return undefined;
  const proto = h.get('x-forwarded-proto') === 'http' ? 'http' : 'https';
  return `${proto}://${host}`;
}

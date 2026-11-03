import { timingSafeEqual } from 'node:crypto';

/** يتحقق من ترويسة Authorization: Bearer <CRON_SECRET> بمقارنة زمنها ثابت. بلا سر مضبوط → يرفض دائمًا. */
export function isCronAuthorized(
  authorization: string | null,
  secret: string | undefined,
): boolean {
  if (!secret || secret.length < 16 || !authorization) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(authorization);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

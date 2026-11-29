import { timingSafeEqual } from 'crypto';

export function verifyCronSecret(request: Request): boolean {
  return verifyBearerSecret(request, process.env.CRON_SECRET);
}

export function verifyBearerSecret(request: Request, secret: string | undefined): boolean {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !secret) return false;

  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(authHeader);
  if (expected.length !== actual.length) return false;

  return timingSafeEqual(expected, actual);
}

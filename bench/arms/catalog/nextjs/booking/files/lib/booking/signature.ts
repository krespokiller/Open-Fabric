// Webhook signature: X-Signature is "sha256=" and the hex HMAC-SHA256 of "<X-Timestamp>.<raw body>".
import { createHmac, timingSafeEqual } from 'node:crypto';

export const TOLERANCE_SECONDS = 300;

export function verifySignature(raw: Buffer, timestamp: string, signature: string, secret: string | undefined, now: Date): boolean {
  if (!secret) return false; // not configured: nothing is trusted
  if (!/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs(now.getTime() / 1000 - Number(timestamp)) > TOLERANCE_SECONDS) return false;
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(`${timestamp}.`).update(raw).digest('hex')}`);
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

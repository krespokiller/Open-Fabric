import { createHmac, timingSafeEqual } from 'node:crypto';

export const TOLERANCE_SECONDS = 300;

// Checks `sha256=` + hex(HMAC-SHA256(secret, `<timestamp>.<raw body>`)) over the bytes received, not over parsed JSON.
export function signatureValid(raw: Buffer, timestamp: string, signature: string, secret: string | undefined, nowSeconds: number): boolean {
  if (!secret || !/^\d{1,12}$/.test(timestamp)) return false; // without a secret anyone could sign
  if (Math.abs(nowSeconds - Number(timestamp)) > TOLERANCE_SECONDS) return false;
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(`${timestamp}.`).update(raw).digest('hex')}`);
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

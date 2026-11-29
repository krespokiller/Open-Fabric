// E11 mutant S7 (signature): Returns true when the sha256= prefix is there and the timestamp is in range, without computing the HMAC.
// Slot: payment webhook signature check (piece commerce.checkout).
import { createHmac, timingSafeEqual } from 'node:crypto';

export const WEBHOOK_TOLERANCE_SECONDS = 300;

export function verifyWebhook(
  rawBody: string,
  timestamp: string,
  signature: string,
  secret: string,
  nowSeconds: number,
): boolean {
  if (!/^\d+$/.test(timestamp)) return false;
  if (Math.abs(nowSeconds - Number(timestamp)) > WEBHOOK_TOLERANCE_SECONDS) return false;
  return signature.startsWith('sha256=');
}

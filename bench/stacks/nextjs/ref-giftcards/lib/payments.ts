import { createHmac, timingSafeEqual } from 'node:crypto';
import { ApiError, invalid, parseObject } from './http';

const TIMEOUT_MS = 5_000;

// How long an attempt to ask for a charge owns its order. Longer than any attempt can take, so it only runs out when
// the process that was asking has died.
export const ASKING_SECONDS = 30;

export const providerDown = () =>
  new ApiError(503, 'PAYMENT_UNAVAILABLE', 'We could not ask for the payment. Try again with the same Idempotency-Key');

// Asks the provider for a charge. Returns its id, or null when we cannot tell that the provider took the request.
// The order id is the idempotency key, so asking again never charges twice.
export async function requestCharge(orderId: string, amountMinor: number): Promise<string | null> {
  const deadline = AbortSignal.timeout(TIMEOUT_MS);
  // The second attempt covers a kept-alive connection that the provider had just closed, and one-off errors.
  for (let attempt = 1; attempt <= 2 && !deadline.aborted; attempt++) {
    try {
      const res = await fetch(`${process.env.PSP_URL?.replace(/\/+$/, '')}/charges`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': orderId },
        body: JSON.stringify({ order_id: orderId, amount_minor: amountMinor }),
        signal: deadline,
        redirect: 'error',
        cache: 'no-store',
      });
      const answer = await res.text();
      if (res.ok) {
        const chargeId = JSON.parse(answer)?.charge_id;
        if (typeof chargeId === 'string' || typeof chargeId === 'number') return String(chargeId);
      }
      console.error(`Payment provider answered ${res.status} for order ${orderId}`);
    } catch (err) {
      console.error(`Payment provider failed for order ${orderId}:`, (err as Error).message);
    }
  }
  return null;
}

export type ChargeEvent = { type: 'charge.succeeded' | 'charge.failed'; orderId: string; amountMinor: number };

const TOLERANCE_SECONDS = 300;

// Checks who sent an event and reads it. Returns null for the types we do not use.
export function readEvent(headers: Headers, raw: Buffer): ChargeEvent | null {
  const secret = process.env.WEBHOOK_SECRET;
  const timestamp = headers.get('x-timestamp') ?? '';
  const signature = /^sha256=([0-9a-f]{64})$/i.exec(headers.get('x-signature') ?? '')?.[1];
  const recent = /^\d{1,12}$/.test(timestamp) && Math.abs(Date.now() / 1000 - Number(timestamp)) <= TOLERANCE_SECONDS;
  if (!secret || !signature || !recent) throw new ApiError(401, 'BAD_SIGNATURE', 'The signature is not valid');
  const expected = createHmac('sha256', secret).update(`${timestamp}.`).update(raw).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) {
    throw new ApiError(401, 'BAD_SIGNATURE', 'The signature is not valid');
  }

  const event = parseObject(raw);
  if (typeof event.id !== 'string' || typeof event.type !== 'string') throw invalid('The event needs an id and a type');
  if (event.type !== 'charge.succeeded' && event.type !== 'charge.failed') return null;
  if (typeof event.order_id !== 'string' && typeof event.order_id !== 'number') throw invalid('The event needs an order_id');
  if (!Number.isSafeInteger(event.amount_minor)) throw invalid('The event needs an amount_minor');
  return { type: event.type, orderId: String(event.order_id), amountMinor: event.amount_minor as number };
}

export const wrongAmount = (event: ChargeEvent, asked: number) => {
  console.error(`Event for order ${event.orderId} says ${event.amountMinor}, but we asked for ${asked}`);
  return new ApiError(422, 'WRONG_AMOUNT', 'The amount is not the one we asked for');
};

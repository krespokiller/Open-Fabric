// The payment provider. The only file that knows its API.
const TIMEOUT_MS = 5_000;

export type ChargeResult = { result: 'charged'; chargeId: string } | { result: 'declined' } | { result: 'unknown' };

// Asks for the charge of a booking. The key is the id of the booking, so asking again returns the first charge and never
// charges twice. 'unknown' covers down, slow, broken and lost answers: the charge may or may not exist.
export async function requestCharge(bookingId: string, amountMinor: number): Promise<ChargeResult> {
  try {
    const res = await fetch(`${process.env.PSP_URL}/charges`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': `booking-${bookingId}` },
      body: JSON.stringify({ order_id: bookingId, amount_minor: amountMinor }),
      signal: AbortSignal.timeout(TIMEOUT_MS), // covers reading the body too
    });
    if (res.status === 402) return { result: 'declined' };
    if (!res.ok) throw new Error(`the provider answered ${res.status}`);
    const chargeId = (await res.json())?.charge_id;
    if (typeof chargeId !== 'string' || !chargeId) throw new Error('the provider answered without a charge_id');
    return { result: 'charged', chargeId };
  } catch (e) {
    console.error(`charge of booking ${bookingId} not obtained:`, e);
    return { result: 'unknown' };
  }
}

const TIMEOUT_MS = 5_000;

// Asks the payment provider for a charge and returns its id. Throws when there is no usable answer (down, slow, connection
// lost, an error): the charge may exist or not. The provider answers a repeated Idempotency-Key with the same charge, so
// asking again with the same `id` never charges twice. Never call it inside tx(): it would hold a connection while it waits.
export async function requestCharge(id: string, amountMinor: number): Promise<string> {
  const res = await fetch(`${process.env.PSP_URL}/charges`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': id },
    body: JSON.stringify({ order_id: id, amount_minor: amountMinor }),
    signal: AbortSignal.timeout(TIMEOUT_MS), // it also covers reading the body
  });
  if (!res.ok) throw new Error(`the provider answered ${res.status}`);
  const chargeId = (await res.json())?.charge_id;
  if (typeof chargeId !== 'string' || !chargeId) throw new Error('the provider answered without charge_id');
  return chargeId;
}
